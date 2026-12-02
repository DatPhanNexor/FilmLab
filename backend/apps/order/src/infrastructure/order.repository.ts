import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import {
  DeliveryMethod,
  DomainEventEnvelope,
  OrderStatus,
  ValidatedLabServiceSnapshot,
} from '@filmlab/contracts';
import { signInternalServiceToken } from '@filmlab/auth';
import { loadPrismaServiceClient } from '@filmlab/common';
import { getTraceContext } from '@filmlab/observability';
import type {
  Order as PrismaOrderRow,
  OrderHistory as PrismaOrderHistoryRow,
  OrderItem as PrismaOrderItemRow,
  Prisma as OrdersPrisma,
  PrismaClient as OrdersPrismaClient,
} from '../../../../prisma/orders/generated/client';
import {
  LabClientPort,
  OrderEntity,
  OrderHistoryEntity,
  OrderItemEntity,
  OrderRepositoryPort,
} from '../domain/order.domain';

export class HttpLabClient implements LabClientPort {
  constructor(
    private readonly labServiceUrl: string,
    private readonly internalSecret: string,
    private readonly timeoutMs = 5000,
  ) {}

  private buildHeaders(): Record<string, string> {
    const trace = getTraceContext();
    return {
      'content-type': 'application/json',
      'x-internal-service-token': signInternalServiceToken('order-service', this.internalSecret),
      ...(trace ? { 'x-correlation-id': trace.correlationId, 'x-request-id': trace.requestId } : {}),
    };
  }

  async validateServicesForOrder(
    labId: string,
    serviceIds: string[],
  ): Promise<{ labId: string; labName: string; snapshots: ValidatedLabServiceSnapshot[] }> {
    const res = await fetch(`${this.labServiceUrl}/internal/labs/${labId}/services/validate`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify({ serviceIds }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (res.status === 400 || res.status === 404) {
      const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
      throw new BadRequestException(errBody.detail || 'Invalid lab or inactive service package');
    }
    if (!res.ok) {
      throw new BadGatewayException(`Lab Service validation failed (${res.status})`);
    }
    return (await res.json()) as {
      labId: string;
      labName: string;
      snapshots: ValidatedLabServiceSnapshot[];
    };
  }

  async isLabMember(labId: string, userId: string): Promise<boolean> {
    const res = await fetch(`${this.labServiceUrl}/internal/labs/${labId}/membership/${userId}`, {
      headers: this.buildHeaders(),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { isMember: boolean };
    return Boolean(body.isMember);
  }

  async getUserLabIds(userId: string): Promise<string[]> {
    const res = await fetch(`${this.labServiceUrl}/internal/users/${userId}/labs`, {
      headers: this.buildHeaders(),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { labIds: string[] };
    return body.labIds ?? [];
  }
}

export class InMemoryOrderRepository implements OrderRepositoryPort {
  private readonly orders = new Map<string, OrderEntity>();
  private readonly idempotencyIndex = new Map<string, string>();
  private readonly processedEvents = new Set<string>();
  public readonly outbox = new Map<string, { event: DomainEventEnvelope<unknown>; publishedAt: Date | null }>();

  async findById(id: string): Promise<OrderEntity | null> {
    return this.orders.get(id) ?? null;
  }

  async findByIdempotencyKey(key: string): Promise<OrderEntity | null> {
    const id = this.idempotencyIndex.get(key);
    return id ? (this.orders.get(id) ?? null) : null;
  }

  async findByCustomer(customerId: string, page: number, limit: number) {
    const list = Array.from(this.orders.values())
      .filter((o) => o.customerId === customerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (page - 1) * limit;
    return { items: list.slice(start, start + limit), total: list.length };
  }

  async findByLabs(labIds: string[], params: { page: number; limit: number; status?: OrderStatus }) {
    const allowed = new Set(labIds);
    let list = Array.from(this.orders.values()).filter((o) => allowed.has(o.labId));
    if (params.status) {
      list = list.filter((o) => o.status === params.status);
    }
    list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (params.page - 1) * params.limit;
    return { items: list.slice(start, start + params.limit), total: list.length };
  }

  async createOrderWithOutbox(input: {
    orderCode: string;
    customerId: string;
    labId: string;
    labNameSnapshot: string;
    deliveryMethod: DeliveryMethod;
    pickupAddress?: string;
    notes?: string;
    totalAmountVnd: number;
    idempotencyKey?: string;
    actorRole: string;
    items: Array<{
      labServiceId: string;
      serviceNameSnapshot: string;
      unitPriceVnd: number;
      filmStock: string;
      filmFormat: string;
      processType: string;
      scanResolution: string;
      printOption: string;
      rollLabel?: string;
      notes?: string;
    }>;
    outboxEvent: DomainEventEnvelope<unknown>;
  }): Promise<OrderEntity> {
    const now = new Date();
    const orderId = input.outboxEvent.aggregateId;
    const items: OrderItemEntity[] = input.items.map((item) => ({
      id: randomUUID(),
      orderId,
      labServiceId: item.labServiceId,
      serviceNameSnapshot: item.serviceNameSnapshot,
      unitPriceVnd: item.unitPriceVnd,
      filmStock: item.filmStock,
      filmFormat: item.filmFormat,
      processType: item.processType,
      scanResolution: item.scanResolution,
      printOption: item.printOption,
      rollLabel: item.rollLabel ?? null,
      notes: item.notes ?? null,
      createdAt: now,
    }));
    const history: OrderHistoryEntity[] = [
      {
        id: randomUUID(),
        orderId,
        fromStatus: null,
        toStatus: OrderStatus.PENDING,
        actorId: input.customerId,
        actorRole: input.actorRole,
        reason: 'Order submitted',
        createdAt: now,
      },
    ];
    const order: OrderEntity = {
      id: orderId,
      orderCode: input.orderCode,
      customerId: input.customerId,
      labId: input.labId,
      labNameSnapshot: input.labNameSnapshot,
      status: OrderStatus.PENDING,
      deliveryMethod: input.deliveryMethod,
      pickupAddress: input.pickupAddress ?? null,
      notes: input.notes ?? null,
      totalAmountVnd: input.totalAmountVnd,
      currency: 'VND',
      idempotencyKey: input.idempotencyKey ?? null,
      confirmedBy: null,
      confirmedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      items,
      history,
    };
    this.orders.set(order.id, order);
    if (input.idempotencyKey) {
      this.idempotencyIndex.set(input.idempotencyKey, order.id);
    }
    this.outbox.set(input.outboxEvent.eventId, { event: input.outboxEvent, publishedAt: null });
    return order;
  }

  async transitionOrderWithOutbox(input: {
    orderId: string;
    fromStatus: OrderStatus;
    toStatus: OrderStatus;
    actorId: string;
    actorRole: string;
    reason?: string;
    outboxEvent?: DomainEventEnvelope<unknown>;
    processedEventId?: string;
    processedEventType?: string;
  }): Promise<OrderEntity> {
    const existing = this.orders.get(input.orderId);
    if (!existing) throw new Error('Order not found');
    const now = new Date();
    const historyEntry: OrderHistoryEntity = {
      id: randomUUID(),
      orderId: existing.id,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      actorId: input.actorId,
      actorRole: input.actorRole,
      reason: input.reason ?? null,
      createdAt: now,
    };
    const updated: OrderEntity = {
      ...existing,
      status: input.toStatus,
      confirmedBy: input.toStatus === OrderStatus.CONFIRMED ? input.actorId : existing.confirmedBy,
      confirmedAt: input.toStatus === OrderStatus.CONFIRMED ? now : existing.confirmedAt,
      completedAt: input.toStatus === OrderStatus.COMPLETED ? now : existing.completedAt,
      updatedAt: now,
      history: [...existing.history, historyEntry],
    };
    this.orders.set(updated.id, updated);
    if (input.outboxEvent) {
      this.outbox.set(input.outboxEvent.eventId, { event: input.outboxEvent, publishedAt: null });
    }
    if (input.processedEventId) {
      this.processedEvents.add(input.processedEventId);
    }
    return updated;
  }

  async hasProcessedEvent(eventId: string): Promise<boolean> {
    return this.processedEvents.has(eventId);
  }

  async markOutboxPublished(eventId: string): Promise<void> {
    const record = this.outbox.get(eventId);
    if (record) record.publishedAt = new Date();
  }

  async findPendingOutbox(limit = 50): Promise<DomainEventEnvelope<unknown>[]> {
    return Array.from(this.outbox.values())
      .filter((r) => r.publishedAt === null)
      .slice(0, limit)
      .map((r) => r.event);
  }

  async healthCheck(): Promise<'memory'> {
    return 'memory';
  }
}

export class PrismaOrderRepository implements OrderRepositoryPort {
  private readonly pool: Pool;
  private readonly prisma: OrdersPrismaClient;

  constructor(databaseUrl: string) {
    const client = loadPrismaServiceClient<OrdersPrismaClient>('orders', databaseUrl);
    this.pool = client.pool;
    this.prisma = client.prisma;
  }

  private mapOrder(
    row: PrismaOrderRow & { items: PrismaOrderItemRow[]; history: PrismaOrderHistoryRow[] },
  ): OrderEntity {
    return {
      ...row,
      status: row.status as OrderStatus,
      deliveryMethod: row.deliveryMethod as DeliveryMethod,
      currency: 'VND',
      history: row.history.map((h) => ({
        ...h,
        fromStatus: (h.fromStatus as OrderStatus | null) ?? null,
        toStatus: h.toStatus as OrderStatus,
      })),
    };
  }

  async findById(id: string): Promise<OrderEntity | null> {
    const row = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
    });
    return row ? this.mapOrder(row) : null;
  }

  async findByIdempotencyKey(key: string): Promise<OrderEntity | null> {
    const row = await this.prisma.order.findUnique({
      where: { idempotencyKey: key },
      include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
    });
    return row ? this.mapOrder(row) : null;
  }

  async findByCustomer(customerId: string, page: number, limit: number) {
    const where: OrdersPrisma.OrderWhereInput = { customerId };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: items.map((r) => this.mapOrder(r)), total };
  }

  async findByLabs(labIds: string[], params: { page: number; limit: number; status?: OrderStatus }) {
    const where: OrdersPrisma.OrderWhereInput = { labId: { in: labIds } };
    if (params.status) where.status = params.status;
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: items.map((r) => this.mapOrder(r)), total };
  }

  async createOrderWithOutbox(input: {
    orderCode: string;
    customerId: string;
    labId: string;
    labNameSnapshot: string;
    deliveryMethod: DeliveryMethod;
    pickupAddress?: string;
    notes?: string;
    totalAmountVnd: number;
    idempotencyKey?: string;
    actorRole: string;
    items: Array<{
      labServiceId: string;
      serviceNameSnapshot: string;
      unitPriceVnd: number;
      filmStock: string;
      filmFormat: string;
      processType: string;
      scanResolution: string;
      printOption: string;
      rollLabel?: string;
      notes?: string;
    }>;
    outboxEvent: DomainEventEnvelope<unknown>;
  }): Promise<OrderEntity> {
    return this.prisma.$transaction(async (tx: OrdersPrisma.TransactionClient) => {
      const order = await tx.order.create({
        data: {
          id: input.outboxEvent.aggregateId,
          orderCode: input.orderCode,
          customerId: input.customerId,
          labId: input.labId,
          labNameSnapshot: input.labNameSnapshot,
          deliveryMethod: input.deliveryMethod,
          pickupAddress: input.pickupAddress ?? null,
          notes: input.notes ?? null,
          totalAmountVnd: input.totalAmountVnd,
          idempotencyKey: input.idempotencyKey ?? null,
          items: { create: input.items },
          history: {
            create: {
              fromStatus: null,
              toStatus: OrderStatus.PENDING,
              actorId: input.customerId,
              actorRole: input.actorRole,
              reason: 'Order submitted',
            },
          },
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      await tx.outboxEvent.create({
        data: {
          id: input.outboxEvent.eventId,
          eventType: input.outboxEvent.eventType,
          aggregateId: input.outboxEvent.aggregateId,
          correlationId: input.outboxEvent.correlationId,
          payload: input.outboxEvent as unknown as OrdersPrisma.InputJsonValue,
        },
      });
      return this.mapOrder(order);
    });
  }

  async transitionOrderWithOutbox(input: {
    orderId: string;
    fromStatus: OrderStatus;
    toStatus: OrderStatus;
    actorId: string;
    actorRole: string;
    reason?: string;
    outboxEvent?: DomainEventEnvelope<unknown>;
    processedEventId?: string;
    processedEventType?: string;
  }): Promise<OrderEntity> {
    return this.prisma.$transaction(async (tx: OrdersPrisma.TransactionClient) => {
      const now = new Date();
      const order = await tx.order.update({
        where: { id: input.orderId },
        data: {
          status: input.toStatus,
          ...(input.toStatus === OrderStatus.CONFIRMED
            ? { confirmedBy: input.actorId, confirmedAt: now }
            : {}),
          ...(input.toStatus === OrderStatus.COMPLETED ? { completedAt: now } : {}),
          history: {
            create: {
              fromStatus: input.fromStatus,
              toStatus: input.toStatus,
              actorId: input.actorId,
              actorRole: input.actorRole,
              reason: input.reason ?? null,
            },
          },
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      if (input.outboxEvent) {
        await tx.outboxEvent.create({
          data: {
            id: input.outboxEvent.eventId,
            eventType: input.outboxEvent.eventType,
            aggregateId: input.outboxEvent.aggregateId,
            correlationId: input.outboxEvent.correlationId,
            payload: input.outboxEvent as unknown as OrdersPrisma.InputJsonValue,
          },
        });
      }

      if (input.processedEventId && input.processedEventType) {
        await tx.processedEvent.create({
          data: {
            eventId: input.processedEventId,
            eventType: input.processedEventType,
          },
        });
      }

      return this.mapOrder(order);
    });
  }

  async hasProcessedEvent(eventId: string): Promise<boolean> {
    const found = await this.prisma.processedEvent.findUnique({ where: { eventId } });
    return Boolean(found);
  }

  async markOutboxPublished(eventId: string): Promise<void> {
    await this.prisma.outboxEvent.update({
      where: { id: eventId },
      data: { publishedAt: new Date() },
    });
  }

  async findPendingOutbox(limit = 50): Promise<DomainEventEnvelope<unknown>[]> {
    const rows = await this.prisma.outboxEvent.findMany({
      where: { publishedAt: null },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows.map((r) => r.payload as unknown as DomainEventEnvelope<unknown>);
  }

  async healthCheck(): Promise<'up' | 'down'> {
    try {
      await this.pool.query('SELECT 1');
      return 'up';
    } catch {
      return 'down';
    }
  }
}
