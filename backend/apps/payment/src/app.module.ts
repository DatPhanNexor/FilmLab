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
  Query,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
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
  labNetPayoutVnd?: number;
  currency: 'VND';
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  provider?: string;
  providerRef: string;
  sandbox?: boolean;
  createdAt: string;
}

export class CreatePaymentIntentDto {
  @IsUUID() orderId!: string;
  @IsUUID() labId!: string;
  @Type(() => Number) @IsInt() @Min(1000) amountVnd!: number;
}

export class CreateVnPayUrlDto {
  @IsUUID() orderId!: string;
  @IsUUID() labId!: string;
  @Type(() => Number) @IsInt() @Min(1000) amountVnd!: number;
  @IsOptional() @IsIn(['vn', 'en']) locale?: 'vn' | 'en';
  @IsOptional() @IsString() @MaxLength(200) orderInfo?: string;
  @IsOptional() @IsString() @MaxLength(24) bankCode?: string;
}

export class SandboxWebhookDto {
  @IsString() @MaxLength(120) providerRef!: string;
  @IsIn(['SUCCEEDED', 'FAILED']) outcome!: 'SUCCEEDED' | 'FAILED';
}

export interface VnPayRuntimeConfig {
  tmnCode?: string;
  hashSecret?: string;
  vnpUrl?: string;
  returnUrl?: string;
}

const VNPAY_SANDBOX_DISCLOSURE = 'VNPay Sandbox / Mock Mode — simulation only; no real money movement';
const VNPAY_CONFIG = 'VNPAY_RUNTIME_CONFIG';
const PLATFORM_COMMISSION_RATE = 0.05;

function isPlaceholderConfig(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return !trimmed || trimmed.startsWith('CHANGE_ME') || trimmed.includes('YOUR_');
}

function encodeVnPayValue(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+');
}

export function buildSortedVnPayQuery(params: Record<string, string | undefined>): string {
  return Object.keys(params)
    .filter((key) => typeof params[key] === 'string' && params[key]!.length > 0)
    .sort()
    .map((key) => `${encodeURIComponent(key)}=${encodeVnPayValue(params[key]!)}`)
    .join('&');
}

export function formatVnPayGmt7Date(now = new Date()): string {
  const gmt7 = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    String(gmt7.getUTCFullYear()) +
    pad(gmt7.getUTCMonth() + 1) +
    pad(gmt7.getUTCDate()) +
    pad(gmt7.getUTCHours()) +
    pad(gmt7.getUTCMinutes()) +
    pad(gmt7.getUTCSeconds())
  );
}

export function signVnPayParams(params: Record<string, string | undefined>, hashSecret: string): string {
  const signData = buildSortedVnPayQuery(params);
  return createHmac('sha512', hashSecret).update(Buffer.from(signData, 'utf8')).digest('hex');
}

export function verifyVnPaySignature(query: Record<string, unknown>, hashSecret: string): boolean {
  if (isPlaceholderConfig(hashSecret)) return false;
  const rawHash = typeof query.vnp_SecureHash === 'string' ? query.vnp_SecureHash.trim() : '';
  if (!/^[0-9a-f]{128}$/i.test(rawHash)) return false;

  const filtered: Record<string, string> = {};
  for (const [k, v] of Object.entries(query)) {
    if (!k.startsWith('vnp_') || k === 'vnp_SecureHash' || k === 'vnp_SecureHashType') continue;
    if (typeof v === 'string' && v.length > 0) {
      filtered[k] = v;
    }
  }
  const expectedHex = signVnPayParams(filtered, hashSecret);
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(rawHash.toLowerCase(), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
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
    @Inject(VNPAY_CONFIG) private readonly vnpayConfig: VnPayRuntimeConfig,
  ) {
    this.webhookVerifier = new SandboxPaymentWebhookAdapter(this.webhookSecret);
  }

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  private buildReconciliation(amountVnd: number, platformFeeVnd?: number) {
    const fee = platformFeeVnd ?? Math.round(amountVnd * PLATFORM_COMMISSION_RATE);
    return {
      grossAmountVnd: amountVnd,
      platformFeeRate: PLATFORM_COMMISSION_RATE,
      platformFeeVnd: fee,
      labNetPayoutVnd: Math.max(0, amountVnd - fee),
    };
  }

  async createIntent(dto: CreatePaymentIntentDto, actor: AuthenticatedActor, provider = 'SANDBOX', customRef?: string): Promise<PaymentRecord> {
    const platformFeeVnd = Math.round(dto.amountVnd * PLATFORM_COMMISSION_RATE);
    const labNetPayoutVnd = Math.max(0, dto.amountVnd - platformFeeVnd);
    const providerRef = customRef ?? `SBX-${randomUUID().slice(0, 10).toUpperCase()}`;
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO payments.payments (order_id, customer_id, lab_id, amount_vnd, platform_fee_vnd, currency, status, provider, provider_ref)
         VALUES ($1,$2,$3,$4,$5,'VND','PENDING',$6,$7) RETURNING *`,
        [dto.orderId, actor.userId, dto.labId, dto.amountVnd, platformFeeVnd, provider, providerRef],
      );
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id,
        amountVnd: r.amount_vnd, platformFeeVnd: r.platform_fee_vnd, labNetPayoutVnd,
        currency: 'VND', status: r.status, provider: r.provider, providerRef: r.provider_ref,
        sandbox: true, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const payment: PaymentRecord = {
      id: randomUUID(), orderId: dto.orderId, customerId: actor.userId, labId: dto.labId,
      amountVnd: dto.amountVnd, platformFeeVnd, labNetPayoutVnd, currency: 'VND', status: 'PENDING',
      provider, providerRef, sandbox: true, createdAt: new Date().toISOString(),
    };
    this.memPayments.set(payment.id, payment);
    return payment;
  }

  async createVnPayCheckoutUrl(dto: CreateVnPayUrlDto, actor: AuthenticatedActor, clientIp: string) {
    const tmnCode = this.vnpayConfig.tmnCode;
    const hashSecret = this.vnpayConfig.hashSecret;
    if (isPlaceholderConfig(tmnCode) || isPlaceholderConfig(hashSecret)) {
      throw new ServiceUnavailableException(
        'VNPay Sandbox credentials (VNP_TMN_CODE, VNP_HASH_SECRET) are not configured in environment.',
      );
    }

    const txnRef = `FLVNP${Date.now().toString(36).toUpperCase()}${randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
    const payment = await this.createIntent(
      { orderId: dto.orderId, labId: dto.labId, amountVnd: dto.amountVnd },
      actor,
      'VNPAY_SANDBOX',
      txnRef,
    );

    const safeOrderInfo = (dto.orderInfo || `FilmLab Order ${dto.orderId.slice(0, 8)} Sandbox`)
      .replace(/[^\x20-\x7E]/g, ' ')
      .trim()
      .slice(0, 180);

    const vnpParams: Record<string, string | undefined> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode!.trim(),
      vnp_Locale: dto.locale === 'en' ? 'en' : 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: safeOrderInfo,
      vnp_OrderType: 'other',
      vnp_Amount: String(Math.round(dto.amountVnd) * 100),
      vnp_ReturnUrl: this.vnpayConfig.returnUrl || 'http://localhost:5173/customer/payments?vnpay=return',
      vnp_IpAddr: (clientIp || '127.0.0.1').slice(0, 45),
      vnp_CreateDate: formatVnPayGmt7Date(),
      ...(dto.bankCode && /^[A-Za-z0-9_]{2,20}$/.test(dto.bankCode) ? { vnp_BankCode: dto.bankCode } : {}),
    };

    const queryString = buildSortedVnPayQuery(vnpParams);
    const secureHash = signVnPayParams(vnpParams, hashSecret!.trim());
    const baseUrl = (this.vnpayConfig.vnpUrl || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html').replace(/\?+$/, '');

    return {
      sandbox: true,
      mode: 'SANDBOX_MOCK',
      disclosure: VNPAY_SANDBOX_DISCLOSURE,
      provider: 'VNPAY_SANDBOX',
      txnRef,
      paymentId: payment.id,
      paymentUrl: `${baseUrl}?${queryString}&vnp_SecureHash=${secureHash}`,
      reconciliation: this.buildReconciliation(payment.amountVnd, payment.platformFeeVnd),
    };
  }

  async handleVnPayIpn(query: Record<string, unknown>) {
    const secret = this.vnpayConfig.hashSecret || '';
    if (!verifyVnPaySignature(query, secret)) {
      return { RspCode: '97', Message: 'Invalid signature', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
    }

    const txnRef = typeof query.vnp_TxnRef === 'string' ? query.vnp_TxnRef.trim() : '';
    const vnpAmount = Number(query.vnp_Amount);
    const responseCode = typeof query.vnp_ResponseCode === 'string' ? query.vnp_ResponseCode : '';
    const txnStatus = typeof query.vnp_TransactionStatus === 'string' ? query.vnp_TransactionStatus : responseCode;
    const vnpTxnNo = typeof query.vnp_TransactionNo === 'string' ? query.vnp_TransactionNo : responseCode;

    if (!txnRef) {
      return { RspCode: '01', Message: 'Order not found', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
    }

    const nextStatus: 'PAID' | 'FAILED' = responseCode === '00' && txnStatus === '00' ? 'PAID' : 'FAILED';
    const ipnEventId = `vnpay:${txnRef}:${vnpTxnNo}`;
    let payment: PaymentRecord | undefined;

    if (this.pool) {
      const { rows } = await this.pool.query('SELECT * FROM payments.payments WHERE provider_ref = $1', [txnRef]);
      if (!rows[0]) {
        return { RspCode: '01', Message: 'Order not found', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
      }
      const r = rows[0];
      payment = {
        id: r.id, orderId: r.order_id, customerId: r.customer_id, labId: r.lab_id,
        amountVnd: r.amount_vnd, platformFeeVnd: r.platform_fee_vnd,
        labNetPayoutVnd: Math.max(0, r.amount_vnd - r.platform_fee_vnd),
        currency: 'VND', status: r.status, provider: r.provider, providerRef: r.provider_ref,
        sandbox: true, createdAt: new Date(r.created_at).toISOString(),
      };
      if (!Number.isFinite(vnpAmount) || vnpAmount !== payment.amountVnd * 100) {
        return { RspCode: '04', Message: 'Invalid amount', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
      }
      if (payment.status !== 'PENDING') {
        return { RspCode: '02', Message: 'Order already confirmed', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
      }
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const upd = await client.query(
          `UPDATE payments.payments SET status = $1, updated_at = NOW() WHERE id = $2 AND status = 'PENDING' RETURNING id`,
          [nextStatus, payment.id],
        );
        if (upd.rowCount === 0) {
          await client.query('ROLLBACK');
          return { RspCode: '02', Message: 'Order already confirmed', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
        }
        await client.query(
          `INSERT INTO payments.webhook_events (event_id, provider, provider_ref, outcome)
           VALUES ($1, 'VNPAY_SANDBOX', $2, $3) ON CONFLICT (event_id) DO NOTHING`,
          [ipnEventId, txnRef, nextStatus === 'PAID' ? 'SUCCEEDED' : 'FAILED'],
        );
        await client.query('COMMIT');
        payment.status = nextStatus;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      payment = Array.from(this.memPayments.values()).find((p) => p.providerRef === txnRef);
      if (!payment) {
        return { RspCode: '01', Message: 'Order not found', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
      }
      if (!Number.isFinite(vnpAmount) || vnpAmount !== payment.amountVnd * 100) {
        return { RspCode: '04', Message: 'Invalid amount', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
      }
      if (payment.status !== 'PENDING') {
        return { RspCode: '02', Message: 'Order already confirmed', sandbox: true, disclosure: VNPAY_SANDBOX_DISCLOSURE };
      }
      this.memWebhookEvents.set(ipnEventId, {
        providerRef: txnRef,
        outcome: nextStatus === 'PAID' ? 'SUCCEEDED' : 'FAILED',
      });
      payment.status = nextStatus;
    }

    await this.eventBus.publish(
      createDomainEvent({
        eventType: nextStatus === 'PAID' ? DOMAIN_EVENTS.PAYMENT_COMPLETED : DOMAIN_EVENTS.PAYMENT_FAILED,
        producer: 'payment-service',
        aggregateId: payment.orderId,
        partitionKey: payment.orderId,
        tenantId: payment.labId,
        payload: {
          paymentId: payment.id,
          orderId: payment.orderId,
          amountVnd: payment.amountVnd,
          platformFeeVnd: payment.platformFeeVnd,
          labNetPayoutVnd: payment.labNetPayoutVnd,
          provider: 'VNPAY_SANDBOX',
          sandbox: true,
          status: payment.status,
        },
      }),
    );

    return {
      RspCode: '00',
      Message: 'Confirm Success',
      sandbox: true,
      disclosure: VNPAY_SANDBOX_DISCLOSURE,
      reconciliation: this.buildReconciliation(payment.amountVnd, payment.platformFeeVnd),
    };
  }

  verifyVnPayReturn(query: Record<string, unknown>) {
    const secret = this.vnpayConfig.hashSecret || '';
    const validSignature = verifyVnPaySignature(query, secret);
    const txnRef = typeof query.vnp_TxnRef === 'string' ? query.vnp_TxnRef : null;
    const responseCode = typeof query.vnp_ResponseCode === 'string' ? query.vnp_ResponseCode : null;
    const rawAmount = Number(query.vnp_Amount);
    const amountVnd = Number.isFinite(rawAmount) ? Math.round(rawAmount / 100) : null;

    return {
      validSignature,
      txnRef,
      responseCode,
      amountVnd,
      previewStatus: validSignature && responseCode === '00' ? 'PAID_PREVIEW' : 'FAILED_OR_INVALID',
      settlementAuthority: 'IPN_REQUIRED',
      sandbox: true,
      disclosure:
        `${VNPAY_SANDBOX_DISCLOSURE}. Return URL is for UI display only; settlement requires verified IPN.`,
      ...(amountVnd !== null ? { reconciliation: this.buildReconciliation(amountVnd) } : {}),
    };
  }

  async getPlatformReconciliation(actor: AuthenticatedActor) {
    if (actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN can view platform payment reconciliation');
    }
    const items = this.pool
      ? (await this.pool.query('SELECT status, amount_vnd, platform_fee_vnd FROM payments.payments')).rows.map((r) => ({
          status: String(r.status),
          amountVnd: Number(r.amount_vnd),
          platformFeeVnd: Number(r.platform_fee_vnd),
        }))
      : Array.from(this.memPayments.values()).map((p) => ({
          status: p.status,
          amountVnd: p.amountVnd,
          platformFeeVnd: p.platformFeeVnd,
        }));

    let grossPaidVnd = 0;
    let platformFeeVnd = 0;
    let refundedVnd = 0;
    let pendingVnd = 0;
    for (const row of items) {
      if (row.status === 'PAID') {
        grossPaidVnd += row.amountVnd;
        platformFeeVnd += row.platformFeeVnd;
      } else if (row.status === 'REFUNDED') {
        refundedVnd += row.amountVnd;
      } else if (row.status === 'PENDING') {
        pendingVnd += row.amountVnd;
      }
    }

    return {
      sandbox: true,
      disclosure: VNPAY_SANDBOX_DISCLOSURE,
      totalTransactions: items.length,
      grossPaidVnd,
      platformFeeVnd,
      labNetPayoutVnd: Math.max(0, grossPaidVnd - platformFeeVnd),
      refundedVnd,
      pendingVnd,
    };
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
        partitionKey: payment.orderId,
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

  async messagingHealth(): Promise<'up' | 'down' | 'memory'> {
    return this.eventBus.healthCheck();
  }
}

@ApiTags('Payments (Sandbox)')
@ApiBearerAuth()
@Controller()
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('payment', {
      database: { status: await this.paymentService.dbHealth() },
      messaging: { status: await this.paymentService.messagingHealth() },
    });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('payment', {
      database: { status: await this.paymentService.dbHealth() },
      messaging: { status: await this.paymentService.messagingHealth() },
    });
  }

  @Post('api/v1/payments/intents')
  createIntent(@Body() dto: CreatePaymentIntentDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.paymentService.createIntent(dto, actor);
  }

  @Post('api/v1/payments/vnpay/create-url')
  createVnPayUrl(
    @Body() dto: CreateVnPayUrlDto,
    @CurrentUser() actor: AuthenticatedActor,
    @Req() req: Request,
  ) {
    return this.paymentService.createVnPayCheckoutUrl(dto, actor, req.ip || '127.0.0.1');
  }

  @Public()
  @Get('payments/vnpay/ipn')
  vnpayIpnDirect(@Query() query: Record<string, unknown>) {
    return this.paymentService.handleVnPayIpn(query);
  }

  @Public()
  @Get('api/v1/payments/vnpay/ipn')
  vnpayIpnGateway(@Query() query: Record<string, unknown>) {
    return this.paymentService.handleVnPayIpn(query);
  }

  @Public()
  @Get('payments/vnpay/return')
  vnpayReturnDirect(@Query() query: Record<string, unknown>) {
    return this.paymentService.verifyVnPayReturn(query);
  }

  @Public()
  @Get('api/v1/payments/vnpay/return')
  vnpayReturnGateway(@Query() query: Record<string, unknown>) {
    return this.paymentService.verifyVnPayReturn(query);
  }

  @Get('api/v1/payments/reconciliation')
  @Roles(UserRole.ADMIN)
  reconciliation(@CurrentUser() actor: AuthenticatedActor) {
    return this.paymentService.getPlatformReconciliation(actor);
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

export function createPaymentAppModule(options?: {
  eventBus?: EventBusPort;
  webhookSecret?: string;
  useMemory?: boolean;
  vnpayConfig?: VnPayRuntimeConfig;
}) {
  const config = loadServiceConfig('payment', 'PAYMENT_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [PaymentController],
    providers: [
      PaymentService,
      { provide: WEBHOOK_SECRET, useValue: options?.webhookSecret ?? config.INTERNAL_SERVICE_SECRET },
      {
        provide: VNPAY_CONFIG,
        useValue: {
          tmnCode: options?.vnpayConfig?.tmnCode ?? process.env.VNP_TMN_CODE,
          hashSecret: options?.vnpayConfig?.hashSecret ?? process.env.VNP_HASH_SECRET,
          vnpUrl:
            options?.vnpayConfig?.vnpUrl ??
            (process.env.VNP_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
          returnUrl:
            options?.vnpayConfig?.returnUrl ??
            (process.env.VNP_RETURN_URL || 'http://localhost:5173/customer/payments?vnpay=return'),
        } satisfies VnPayRuntimeConfig,
      },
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
