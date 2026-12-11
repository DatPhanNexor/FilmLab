import {
  Body,
  Controller,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  OnModuleDestroy,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, MaxLength } from 'class-validator';
import { randomUUID } from 'node:crypto';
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
import { buildHealthPayload } from '@filmlab/observability';

const SHIPMENT_STATUSES = [
  'REQUESTED', 'ASSIGNED', 'PICKED_UP', 'DELIVERED_TO_LAB', 'RETURN_IN_TRANSIT', 'DELIVERED_TO_CUSTOMER',
] as const;

export class CreateShipmentDto {
  @IsUUID() orderId!: string;
  @IsUUID() labId!: string;
  @IsString() @MaxLength(300) pickupAddress!: string;
  @IsString() @MaxLength(300) deliveryAddress!: string;
}

export class UpdateShipmentStatusDto {
  @IsIn(SHIPMENT_STATUSES) status!: (typeof SHIPMENT_STATUSES)[number];
}

const LOGISTICS_PG_POOL = 'LOGISTICS_PG_POOL';

@Injectable()
export class LogisticsService implements OnModuleDestroy {
  private readonly memShipments = new Map<string, {
    id: string; orderId: string; customerId: string; labId: string; courierId?: string | null;
    pickupAddress: string; deliveryAddress: string; status: string; trackingCode: string; updatedAt: string;
  }>();

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    @Inject(LOGISTICS_PG_POOL) private readonly pool: Pool | null,
  ) {}

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  async createShipment(dto: CreateShipmentDto, actor: AuthenticatedActor) {
    const trackingCode = `FL-LOG-${randomUUID().slice(0, 8).toUpperCase()}`;
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO logistics.shipments (order_id, customer_id, lab_id, pickup_address, delivery_address, status, tracking_code)
         VALUES ($1,$2,$3,$4,$5,'REQUESTED',$6) RETURNING *`,
        [dto.orderId, actor.userId, dto.labId, dto.pickupAddress, dto.deliveryAddress, trackingCode],
      );
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id, courierId: r.courier_id,
        pickupAddress: r.pickup_address, deliveryAddress: r.delivery_address, status: r.status,
        trackingCode: r.tracking_code, updatedAt: new Date(r.updated_at).toISOString(),
      };
    }
    const shipment = {
      id: randomUUID(), orderId: dto.orderId, customerId: actor.userId, labId: dto.labId, courierId: null,
      pickupAddress: dto.pickupAddress, deliveryAddress: dto.deliveryAddress, status: 'REQUESTED',
      trackingCode, updatedAt: new Date().toISOString(),
    };
    this.memShipments.set(shipment.id, shipment);
    return shipment;
  }

  async updateStatus(id: string, status: string, actor: AuthenticatedActor) {
    let shipment: { id: string; orderId: string; customerId: string; labId: string; status: string; [k: string]: unknown };
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE logistics.shipments SET status = $1, courier_id = COALESCE(courier_id, $2), updated_at = NOW() WHERE id = $3 RETURNING *`,
        [status, actor.userId, id],
      );
      if (!rows[0]) throw new NotFoundException('Shipment not found');
      const r = rows[0];
      shipment = {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id, courierId: r.courier_id,
        pickupAddress: r.pickup_address, deliveryAddress: r.delivery_address, status: r.status,
        trackingCode: r.tracking_code, updatedAt: new Date(r.updated_at).toISOString(),
      };
    } else {
      const s = this.memShipments.get(id);
      if (!s) throw new NotFoundException('Shipment not found');
      s.status = status;
      s.courierId = s.courierId ?? actor.userId;
      s.updatedAt = new Date().toISOString();
      shipment = s;
    }

    await this.eventBus.publish(
      createDomainEvent({
        eventType: DOMAIN_EVENTS.LOGISTICS_STATUS_CHANGED,
        producer: 'logistics-service',
        aggregateId: shipment.id,
        partitionKey: shipment.orderId,
        tenantId: shipment.labId,
        payload: {
          shipmentId: shipment.id,
          orderId: shipment.orderId,
          customerId: shipment.customerId,
          status: shipment.status,
        },
      }),
    );
    return shipment;
  }

  async listShipments(actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = actor.role === UserRole.ADMIN || actor.role === UserRole.DELIVERY_PARTNER
        ? await this.pool.query('SELECT * FROM logistics.shipments ORDER BY created_at DESC LIMIT 100')
        : await this.pool.query('SELECT * FROM logistics.shipments WHERE customer_id = $1 ORDER BY created_at DESC', [actor.userId]);
      return rows.map((r) => ({
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id, courierId: r.courier_id,
        pickupAddress: r.pickup_address, deliveryAddress: r.delivery_address, status: r.status,
        trackingCode: r.tracking_code, updatedAt: new Date(r.updated_at).toISOString(),
      }));
    }
    return Array.from(this.memShipments.values()).filter(
      (s) => actor.role === UserRole.ADMIN || actor.role === UserRole.DELIVERY_PARTNER || s.customerId === actor.userId,
    );
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }

  async messagingHealth(): Promise<'up' | 'down' | 'memory'> {
    return this.eventBus.healthCheck();
  }
}

@ApiTags('Logistics')
@ApiBearerAuth()
@Controller()
export class LogisticsController {
  constructor(private readonly logisticsService: LogisticsService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('logistics', {
      database: { status: await this.logisticsService.dbHealth() },
      messaging: { status: await this.logisticsService.messagingHealth() },
    });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('logistics', {
      database: { status: await this.logisticsService.dbHealth() },
      messaging: { status: await this.logisticsService.messagingHealth() },
    });
  }

  @Post('api/v1/logistics/shipments')
  create(@Body() dto: CreateShipmentDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.createShipment(dto, actor);
  }

  @Get('api/v1/logistics/shipments')
  list(@CurrentUser() actor: AuthenticatedActor) {
    return this.logisticsService.listShipments(actor);
  }

  @Patch('api/v1/logistics/shipments/:id/status')
  @Roles(UserRole.DELIVERY_PARTNER, UserRole.LAB_OWNER, UserRole.ADMIN)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShipmentStatusDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.logisticsService.updateStatus(id, dto.status, actor);
  }
}

export function createLogisticsAppModule(options?: { eventBus?: EventBusPort; useMemory?: boolean }) {
  const config = loadServiceConfig('logistics', 'LOGISTICS_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [LogisticsController],
    providers: [
      LogisticsService,
      {
        provide: LOGISTICS_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'logistics')),
      },
      {
        provide: APP_GUARD,
        inject: [Reflector],
        useFactory: (reflector: Reflector) =>
          new JwtAuthGuard(reflector, {
            supabaseJwtSecret: config.SUPABASE_JWT_SECRET,
            supabaseJwksUrl: config.SUPABASE_JWKS_URL,
            supabaseIssuer: config.SUPABASE_URL ? `${config.SUPABASE_URL}/auth/v1` : undefined,
            supabaseAudience: config.SUPABASE_AUDIENCE,
            internalServiceSecret: config.INTERNAL_SERVICE_SECRET,
            allowDevJwtFallback: config.ALLOW_DEV_JWT_FALLBACK,
          }),
      },
      { provide: APP_GUARD, useClass: RolesGuard },
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('logistics') },
    ],
  })
  class LogisticsAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return LogisticsAppModule;
}

@Module({ imports: [createLogisticsAppModule()] })
export class AppModule {}
