import {
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  OnModuleDestroy,
  Param,
  ParseUUIDPipe,
  Post,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Pool } from 'pg';
import { AuthenticatedActor, DOMAIN_EVENTS, UserRole } from '@filmlab/contracts';
import { CurrentUser, JwtAuthGuard, Public, Roles, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware, createBoundedPgPool } from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import {
  createDomainEvent,
  createServiceEventBus,
  EVENT_BUS_TOKEN,
  EventBusPort,
  InMemoryEventBus,
} from '@filmlab/messaging';
import { buildHealthPayload, StructuredLogger } from '@filmlab/observability';

export interface PaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  labId: string;
  amountVnd: number;
  platformFeeVnd: number;
  currency: 'VND';
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  providerRef: string;
  createdAt: string;
}

export class CreatePaymentIntentDto {
  @IsUUID() orderId!: string;
  @IsUUID() labId!: string;
  @Type(() => Number) @IsInt() @Min(1000) amountVnd!: number;
}

export class SandboxWebhookDto {
  @IsString() @MaxLength(120) providerRef!: string;
  @IsIn(['SUCCEEDED', 'FAILED']) outcome!: 'SUCCEEDED' | 'FAILED';
}

const WEBHOOK_SECRET = 'PAYMENT_WEBHOOK_SECRET';
const PAYMENT_PG_POOL = 'PAYMENT_PG_POOL';
const WEBHOOK_MAX_AGE_SECONDS = 300;
const MAX_MEM_WEBHOOK_EVENTS = 1000;

export interface PaymentWebhookVerifier {
  verifyAndValidateWindow(params: {
    providerRef: string;
    outcome: 'SUCCEEDED' | 'FAILED';
    signature?: string;
    timestamp?: string;
    eventId?: string;
  }): { eventId: string | null; timestampSec: number };
}

class SandboxPaymentWebhookAdapter implements PaymentWebhookVerifier {
  constructor(private readonly webhookSecret: string) {}

  verifyAndValidateWindow(params: {
    providerRef: string;
    outcome: 'SUCCEEDED' | 'FAILED';
    signature?: string;
    timestamp?: string;
    eventId?: string;
  }): { eventId: string | null; timestampSec: number } {
    if (!params.signature) {
      throw new UnauthorizedException('Missing webhook signature');
    }
    if (!params.timestamp || !params.timestamp.trim()) {
      throw new UnauthorizedException('Missing webhook timestamp');
    }
    const parsedTs = Number(params.timestamp);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(parsedTs) || Math.abs(nowSec - parsedTs) > WEBHOOK_MAX_AGE_SECONDS) {
      throw new UnauthorizedException('Webhook timestamp expired or invalid');
    }
    const payloadToSign = `${parsedTs}.${params.providerRef}:${params.outcome}`;
    const expected = createHmac('sha256', this.webhookSecret).update(payloadToSign).digest('hex');
    const a = Buffer.from(params.signature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid payment webhook signature');
    }
    const eventId = params.eventId?.trim().slice(0, 128) || null;
    return { eventId, timestampSec: parsedTs };
  }
}

@Injectable()
export class PaymentService implements OnModuleDestroy {
  private readonly memPayments = new Map<string, PaymentRecord>();
  private readonly memWebhookEvents = new Map<string, { providerRef: string; outcome: string }>();
  private readonly logger = new StructuredLogger('payment');
  private readonly webhookVerifier: PaymentWebhookVerifier;

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    @Inject(WEBHOOK_SECRET) private readonly webhookSecret: string,
    @Inject(PAYMENT_PG_POOL) private readonly pool: Pool | null,
  ) {
    this.webhookVerifier = new SandboxPaymentWebhookAdapter(this.webhookSecret);
  }

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  async createIntent(dto: CreatePaymentIntentDto, actor: AuthenticatedActor): Promise<PaymentRecord> {
    const platformFeeVnd = Math.round(dto.amountVnd * 0.05);
    const providerRef = `SBX-${randomUUID().slice(0, 10).toUpperCase()}`;
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO payments.payments (order_id, customer_id, lab_id, amount_vnd, platform_fee_vnd, currency, status, provider, provider_ref)
         VALUES ($1,$2,$3,$4,$5,'VND','PENDING','SANDBOX',$6) RETURNING *`,
        [dto.orderId, actor.userId, dto.labId, dto.amountVnd, platformFeeVnd, providerRef],
      );
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id,
        amountVnd: r.amount_vnd, platformFeeVnd: r.platform_fee_vnd, currency: 'VND',
        status: r.status, providerRef: r.provider_ref, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const payment: PaymentRecord = {
      id: randomUUID(), orderId: dto.orderId, customerId: actor.userId, labId: dto.labId,
      amountVnd: dto.amountVnd, platformFeeVnd, currency: 'VND', status: 'PENDING',
      providerRef, createdAt: new Date().toISOString(),
    };
    this.memPayments.set(payment.id, payment);
    return payment;
  }

  async processSandboxWebhook(
    dto: SandboxWebhookDto,
    signature: string | undefined,
    webhookTimestamp?: string,
    webhookEventId?: string,
  ) {
    let verified: { eventId: string | null; timestampSec: number };
    try {
      verified = this.webhookVerifier.verifyAndValidateWindow({
        providerRef: dto.providerRef,
        outcome: dto.outcome,
        signature,
        timestamp: webhookTimestamp,
        eventId: webhookEventId,
      });
    } catch (err) {
      this.logger.warn('Payment webhook verification rejected', {
        providerRef: dto.providerRef,
        reason: err instanceof Error ? err.message : 'rejected',
      });
      throw err;
    }

    const nextStatus = dto.outcome === 'SUCCEEDED' ? 'PAID' : 'FAILED';
    let payment: PaymentRecord | undefined;

    if (this.pool) {
      if (verified.eventId) {
        const existingEvt = await this.pool.query(
          'SELECT event_id, provider_ref, outcome FROM payments.webhook_events WHERE event_id = $1',
          [verified.eventId],
        );
        if (existingEvt.rows[0]) {
          const prev = existingEvt.rows[0] as { provider_ref: string; outcome: string };
          if (prev.provider_ref !== dto.providerRef || prev.outcome !== dto.outcome) {
            throw new ConflictException('Webhook event ID already recorded for a different payload');
          }
        }
      }
      const { rows } = await this.pool.query('SELECT * FROM payments.payments WHERE provider_ref = $1', [dto.providerRef]);
      if (!rows[0]) throw new NotFoundException('Payment reference not found');
      const r = rows[0];
      payment = {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id,
        amountVnd: r.amount_vnd, platformFeeVnd: r.platform_fee_vnd, currency: 'VND',
        status: r.status, providerRef: r.provider_ref, createdAt: new Date(r.created_at).toISOString(),
      };
      if (payment.status === nextStatus) {
        return { idempotent: true, payment };
      }
      if (payment.status !== 'PENDING') {
        throw new ConflictException(`Cannot transition finalized payment status ${payment.status} to ${nextStatus}`);
      }
      await this.pool.query('UPDATE payments.payments SET status = $1, updated_at = NOW() WHERE id = $2', [nextStatus, payment.id]);
      if (verified.eventId) {
        await this.pool.query(
          `INSERT INTO payments.webhook_events (event_id, provider, provider_ref, outcome)
           VALUES ($1, 'SANDBOX', $2, $3) ON CONFLICT (event_id) DO NOTHING`,
          [verified.eventId, dto.providerRef, dto.outcome],
        );
      }
      payment.status = nextStatus;
    } else {
      if (verified.eventId) {
        const prev = this.memWebhookEvents.get(verified.eventId);
        if (prev && (prev.providerRef !== dto.providerRef || prev.outcome !== dto.outcome)) {
          throw new ConflictException('Webhook event ID already recorded for a different payload');
        }
      }
      payment = Array.from(this.memPayments.values()).find((p) => p.providerRef === dto.providerRef);
      if (!payment) throw new NotFoundException('Payment reference not found');
      if (payment.status === nextStatus) {
        return { idempotent: true, payment };
      }
      if (payment.status !== 'PENDING') {
        throw new ConflictException(`Cannot transition finalized payment status ${payment.status} to ${nextStatus}`);
      }
      if (verified.eventId) {
        if (this.memWebhookEvents.size >= MAX_MEM_WEBHOOK_EVENTS) {
          const oldest = this.memWebhookEvents.keys().next().value;
          if (oldest) this.memWebhookEvents.delete(oldest);
        }
        this.memWebhookEvents.set(verified.eventId, { providerRef: dto.providerRef, outcome: dto.outcome });
      }
      payment.status = nextStatus;
    }

    await this.eventBus.publish(
      createDomainEvent({
        eventType: dto.outcome === 'SUCCEEDED' ? DOMAIN_EVENTS.PAYMENT_COMPLETED : DOMAIN_EVENTS.PAYMENT_FAILED,
        producer: 'payment-service',
        aggregateId: payment.orderId,
        tenantId: payment.labId,
        payload: { paymentId: payment.id, orderId: payment.orderId, amountVnd: payment.amountVnd, status: payment.status },
      }),
    );
    return { idempotent: false, payment };
  }

  async listMyPayments(actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = actor.role === UserRole.ADMIN
        ? await this.pool.query('SELECT * FROM payments.payments ORDER BY created_at DESC LIMIT 100')
        : await this.pool.query('SELECT * FROM payments.payments WHERE customer_id = $1 ORDER BY created_at DESC', [actor.userId]);
      return rows.map((r) => ({
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id,
        amountVnd: r.amount_vnd, platformFeeVnd: r.platform_fee_vnd, currency: 'VND',
        status: r.status, providerRef: r.provider_ref, createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memPayments.values()).filter(
      (p) => actor.role === UserRole.ADMIN || p.customerId === actor.userId,
    );
  }

  async refund(id: string, actor: AuthenticatedActor) {
    if (actor.role !== UserRole.ADMIN) throw new ForbiddenException('Only ADMIN can execute refunds');
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE payments.payments SET status = 'REFUNDED', updated_at = NOW() WHERE id = $1 RETURNING *`,
        [id],
      );
      if (!rows[0]) throw new NotFoundException('Payment not found');
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id,
        amountVnd: r.amount_vnd, platformFeeVnd: r.platform_fee_vnd, currency: 'VND',
        status: r.status, providerRef: r.provider_ref, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const payment = this.memPayments.get(id);
    if (!payment) throw new NotFoundException('Payment not found');
    payment.status = 'REFUNDED';
    return payment;
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }
}

@ApiTags('Payments (Sandbox)')
@ApiBearerAuth()
@Controller()
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('payment', { database: { status: await this.paymentService.dbHealth() } });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('payment', { database: { status: await this.paymentService.dbHealth() } });
  }

  @Post('api/v1/payments/intents')
  createIntent(@Body() dto: CreatePaymentIntentDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.paymentService.createIntent(dto, actor);
  }

  @Get('api/v1/payments/my')
  myPayments(@CurrentUser() actor: AuthenticatedActor) {
    return this.paymentService.listMyPayments(actor);
  }

  @Public()
  @Post('api/v1/payments/webhooks/sandbox')
  webhook(
    @Body() dto: SandboxWebhookDto,
    @Headers('x-filmlab-signature') signature?: string,
    @Headers('x-filmlab-timestamp') timestamp?: string,
    @Headers('x-filmlab-event-id') eventId?: string,
  ) {
    return this.paymentService.processSandboxWebhook(dto, signature, timestamp, eventId);
  }

  @Post('api/v1/payments/:id/refund')
  @Roles(UserRole.ADMIN)
  refund(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedActor) {
    return this.paymentService.refund(id, actor);
  }
}

export function createPaymentAppModule(options?: { eventBus?: EventBusPort; webhookSecret?: string; useMemory?: boolean }) {
  const config = loadServiceConfig('payment', 'PAYMENT_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [PaymentController],
    providers: [
      PaymentService,
      { provide: WEBHOOK_SECRET, useValue: options?.webhookSecret ?? config.INTERNAL_SERVICE_SECRET },
      {
        provide: PAYMENT_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'payment')),
      },
      {
        provide: APP_GUARD,
        inject: [Reflector],
        useFactory: (reflector: Reflector) =>
          new JwtAuthGuard(reflector, {
            supabaseJwtSecret: config.SUPABASE_JWT_SECRET,
            supabaseJwksUrl: config.SUPABASE_JWKS_URL,
            supabaseIssuer: config.SUPABASE_URL ? `${config.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1` : undefined,
            supabaseAudience: config.SUPABASE_AUDIENCE,
            internalServiceSecret: config.INTERNAL_SERVICE_SECRET,
            allowDevJwtFallback: config.ALLOW_DEV_JWT_FALLBACK,
          }),
      },
      { provide: APP_GUARD, useClass: RolesGuard },
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('payment') },
    ],
  })
  class PaymentAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return PaymentAppModule;
}

@Module({ imports: [createPaymentAppModule()] })
export class AppModule {}
