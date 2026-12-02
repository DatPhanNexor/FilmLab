import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import {
  AuthenticatedActor,
  DeliveryMethod,
  DOMAIN_EVENTS,
  DomainEventEnvelope,
  OrderCancelledPayload,
  OrderConfirmedPayload,
  OrderCreatedPayload,
  OrderStatus,
  UserRole,
  WorkflowCompletedPayload,
} from '@filmlab/contracts';
import { createDomainEvent, EVENT_BUS_TOKEN, EventBusPort } from '@filmlab/messaging';
import { getTraceContext, StructuredLogger } from '@filmlab/observability';
import {
  canTransitionOrderStatus,
  computeOrderTotalVnd,
  LAB_CLIENT,
  LabClientPort,
  ORDER_REPOSITORY,
  OrderEntity,
  OrderRepositoryPort,
} from '../domain/order.domain';

export interface CreateOrderRollInput {
  labServiceId: string;
  filmStock: string;
  quantity?: number;
  rollLabel?: string;
  notes?: string;
}

@Injectable()
export class OrderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new StructuredLogger('order');
  private outboxTimer?: NodeJS.Timeout;

  constructor(
    @Inject(ORDER_REPOSITORY) private readonly repo: OrderRepositoryPort,
    @Inject(LAB_CLIENT) private readonly labClient: LabClientPort,
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) return;
    this.outboxTimer = setInterval(() => {
      void this.replayPendingOutbox().catch(() => undefined);
    }, 15_000);
    this.outboxTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.outboxTimer) {
      clearInterval(this.outboxTimer);
      this.outboxTimer = undefined;
    }
  }

  async replayPendingOutbox(limit = 50): Promise<number> {
    const pending = await this.repo.findPendingOutbox(limit);
    let published = 0;
    for (const evt of pending) {
      try {
        await this.eventBus.publish(evt);
        await this.repo.markOutboxPublished(evt.eventId);
        published += 1;
      } catch (err) {
        this.logger.warn('Order outbox sweep deferred', {
          eventId: evt.eventId,
          error: err instanceof Error ? err.message : String(err),
        });
        break;
      }
    }
    return published;
  }

  private generateOrderCode(): string {
    const date = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const rand = randomBytes(3).toString('hex').slice(0, 4).toUpperCase();
    return `FL-${date}-${rand}`;
  }

  async createOrder(
    actor: AuthenticatedActor,
    input: {
      labId: string;
      deliveryMethod: DeliveryMethod;
      pickupAddress?: string;
      notes?: string;
      items: CreateOrderRollInput[];
      idempotencyKey?: string;
    },
  ): Promise<OrderEntity> {
    if (input.idempotencyKey) {
      const existing = await this.repo.findByIdempotencyKey(input.idempotencyKey);
      if (existing) {
        if (existing.customerId !== actor.userId) {
          throw new ConflictException('Idempotency key belongs to another customer');
        }
        return existing;
      }
    }

    if (input.deliveryMethod === DeliveryMethod.PICKUP && !input.pickupAddress?.trim()) {
      throw new BadRequestException('pickupAddress is required when deliveryMethod is PICKUP');
    }

    // Expand quantities into individual roll items (1 order_item = 1 physical film roll)
    const expandedRequested: Array<{
      labServiceId: string;
      filmStock: string;
      rollLabel?: string;
      notes?: string;
    }> = [];
    for (const item of input.items) {
      const qty = item.quantity ?? 1;
      for (let i = 0; i < qty; i++) {
        expandedRequested.push({
          labServiceId: item.labServiceId,
          filmStock: item.filmStock,
          rollLabel: qty > 1 && item.rollLabel ? `${item.rollLabel} #${i + 1}` : item.rollLabel,
          notes: item.notes,
        });
      }
    }
    if (expandedRequested.length === 0 || expandedRequested.length > 50) {
      throw new BadRequestException('Order must contain between 1 and 50 film rolls');
    }

    // Authoritative server-side price lookup from Lab Service — NEVER trust client price!
    const uniqueServiceIds = Array.from(new Set(expandedRequested.map((i) => i.labServiceId)));
    const validated = await this.labClient.validateServicesForOrder(input.labId, uniqueServiceIds);
    const snapshotMap = new Map(validated.snapshots.map((s) => [s.serviceId, s]));

    const resolvedItems = expandedRequested.map((reqItem) => {
      const snap = snapshotMap.get(reqItem.labServiceId);
      if (!snap) {
        throw new BadRequestException(`Service ${reqItem.labServiceId} is not active at this lab`);
      }
      return {
        labServiceId: snap.serviceId,
        serviceNameSnapshot: snap.serviceName,
        unitPriceVnd: snap.unitPriceVnd,
        filmStock: reqItem.filmStock,
        filmFormat: snap.filmFormat,
        processType: snap.processType,
        scanResolution: snap.scanResolution,
        printOption: snap.printOption,
        rollLabel: reqItem.rollLabel,
        notes: reqItem.notes,
      };
    });

    const totalAmountVnd = computeOrderTotalVnd(resolvedItems);
    const orderId = randomUUID();
    const orderCode = this.generateOrderCode();
    const correlationId = getTraceContext()?.correlationId;

    const outboxEvent = createDomainEvent<OrderCreatedPayload>({
      eventType: DOMAIN_EVENTS.ORDER_CREATED,
      producer: 'order-service',
      aggregateId: orderId,
      tenantId: validated.labId,
      correlationId,
      payload: {
        orderId,
        orderCode,
        customerId: actor.userId,
        labId: validated.labId,
        totalAmountVnd,
        currency: 'VND',
        itemCount: resolvedItems.length,
      },
    });

    const order = await this.repo.createOrderWithOutbox({
      orderCode,
      customerId: actor.userId,
      labId: validated.labId,
      labNameSnapshot: validated.labName,
      deliveryMethod: input.deliveryMethod,
      pickupAddress: input.pickupAddress,
      notes: input.notes,
      totalAmountVnd,
      idempotencyKey: input.idempotencyKey,
      actorRole: actor.role,
      items: resolvedItems,
      outboxEvent,
    });

    await this.relayEvent(outboxEvent);
    return order;
  }

  async getMyOrders(actor: AuthenticatedActor, page: number, limit: number) {
    return this.repo.findByCustomer(actor.userId, page, limit);
  }

  async getOrderById(orderId: string, actor: AuthenticatedActor): Promise<OrderEntity> {
    const order = await this.repo.findById(orderId);
    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    if (actor.role === UserRole.ADMIN || order.customerId === actor.userId) {
      return order;
    }
    const isMember = await this.labClient.isLabMember(order.labId, actor.userId);
    if (!isMember) {
      throw new ForbiddenException('You are not authorized to access this order');
    }
    return order;
  }

  async getLabOrders(
    actor: AuthenticatedActor,
    params: { page: number; limit: number; labId?: string; status?: OrderStatus },
  ) {
    if (
      actor.role !== UserRole.LAB_OWNER &&
      actor.role !== UserRole.STAFF &&
      actor.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException('Only Lab Owner, Staff, or ADMIN can access lab orders');
    }

    if (actor.role === UserRole.ADMIN) {
      const targetLabs = params.labId ? [params.labId] : await this.labClient.getUserLabIds(actor.userId);
      if (targetLabs.length === 0) return { items: [], total: 0 };
      return this.repo.findByLabs(targetLabs, params);
    }

    const memberLabIds = await this.labClient.getUserLabIds(actor.userId);
    if (params.labId) {
      if (!memberLabIds.includes(params.labId)) {
        throw new ForbiddenException('Cross-tenant access denied: you are not assigned to this Film Lab');
      }
      return this.repo.findByLabs([params.labId], params);
    }
    if (memberLabIds.length === 0) {
      return { items: [], total: 0 };
    }
    return this.repo.findByLabs(memberLabIds, params);
  }

  private async assertLabOperatorAccess(order: OrderEntity, actor: AuthenticatedActor) {
    if (actor.role === UserRole.ADMIN) return;
    if (actor.role !== UserRole.LAB_OWNER && actor.role !== UserRole.STAFF) {
      throw new ForbiddenException('Only Lab Owner, Staff, or ADMIN can perform this action');
    }
    const isMember = await this.labClient.isLabMember(order.labId, actor.userId);
    if (!isMember) {
      throw new ForbiddenException('Cross-tenant action denied: order belongs to another Film Lab');
    }
  }

  async confirmOrder(orderId: string, actor: AuthenticatedActor, reason?: string): Promise<OrderEntity> {
    const order = await this.repo.findById(orderId);
    if (!order) throw new NotFoundException(`Order ${orderId} not found`);
    await this.assertLabOperatorAccess(order, actor);

    if (!canTransitionOrderStatus(order.status, OrderStatus.CONFIRMED)) {
      throw new ConflictException(
        `Order ${order.orderCode} cannot transition from ${order.status} to CONFIRMED`,
      );
    }

    const outboxEvent = createDomainEvent<OrderConfirmedPayload>({
      eventType: DOMAIN_EVENTS.ORDER_CONFIRMED,
      producer: 'order-service',
      aggregateId: order.id,
      tenantId: order.labId,
      correlationId: getTraceContext()?.correlationId,
      payload: {
        orderId: order.id,
        orderCode: order.orderCode,
        customerId: order.customerId,
        labId: order.labId,
        confirmedBy: actor.userId,
        items: order.items.map((item) => ({
          orderItemId: item.id,
          labServiceId: item.labServiceId,
          serviceNameSnapshot: item.serviceNameSnapshot,
          filmStock: item.filmStock,
          filmFormat: item.filmFormat,
          processType: item.processType,
          scanResolution: item.scanResolution,
        })),
      },
    });

    const updated = await this.repo.transitionOrderWithOutbox({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: OrderStatus.CONFIRMED,
      actorId: actor.userId,
      actorRole: actor.role,
      reason: reason || 'Confirmed by Film Lab',
      outboxEvent,
    });

    await this.relayEvent(outboxEvent);
    return updated;
  }

  async rejectOrder(orderId: string, actor: AuthenticatedActor, reason?: string): Promise<OrderEntity> {
    const order = await this.repo.findById(orderId);
    if (!order) throw new NotFoundException(`Order ${orderId} not found`);
    await this.assertLabOperatorAccess(order, actor);

    if (!canTransitionOrderStatus(order.status, OrderStatus.REJECTED)) {
      throw new ConflictException(
        `Order ${order.orderCode} cannot transition from ${order.status} to REJECTED`,
      );
    }

    const outboxEvent = createDomainEvent<OrderCancelledPayload>({
      eventType: DOMAIN_EVENTS.ORDER_CANCELLED,
      producer: 'order-service',
      aggregateId: order.id,
      correlationId: getTraceContext()?.correlationId,
      payload: {
        orderId: order.id,
        orderCode: order.orderCode,
        customerId: order.customerId,
        labId: order.labId,
        cancelledBy: actor.userId,
        finalStatus: OrderStatus.REJECTED,
        reason,
      },
    });

    const updated = await this.repo.transitionOrderWithOutbox({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: OrderStatus.REJECTED,
      actorId: actor.userId,
      actorRole: actor.role,
      reason: reason || 'Rejected by Film Lab',
      outboxEvent,
    });

    await this.relayEvent(outboxEvent);
    return updated;
  }

  async cancelOrder(orderId: string, actor: AuthenticatedActor, reason?: string): Promise<OrderEntity> {
    const order = await this.repo.findById(orderId);
    if (!order) throw new NotFoundException(`Order ${orderId} not found`);

    const isCustomerOwner = order.customerId === actor.userId;
    const isAdmin = actor.role === UserRole.ADMIN;
    const isLabOwner =
      actor.role === UserRole.LAB_OWNER && (await this.labClient.isLabMember(order.labId, actor.userId));

    if (!isCustomerOwner && !isAdmin && !isLabOwner) {
      throw new ForbiddenException('Not authorized to cancel this order');
    }

    if (!canTransitionOrderStatus(order.status, OrderStatus.CANCELLED)) {
      throw new ConflictException(
        `Order ${order.orderCode} cannot transition from ${order.status} to CANCELLED`,
      );
    }

    const outboxEvent = createDomainEvent<OrderCancelledPayload>({
      eventType: DOMAIN_EVENTS.ORDER_CANCELLED,
      producer: 'order-service',
      aggregateId: order.id,
      correlationId: getTraceContext()?.correlationId,
      payload: {
        orderId: order.id,
        orderCode: order.orderCode,
        customerId: order.customerId,
        labId: order.labId,
        cancelledBy: actor.userId,
        finalStatus: OrderStatus.CANCELLED,
        reason,
      },
    });

    const updated = await this.repo.transitionOrderWithOutbox({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: OrderStatus.CANCELLED,
      actorId: actor.userId,
      actorRole: actor.role,
      reason: reason || 'Cancelled by requester',
      outboxEvent,
    });

    await this.relayEvent(outboxEvent);
    return updated;
  }

  async handleWorkflowCompletedEvent(
    event: DomainEventEnvelope<WorkflowCompletedPayload>,
  ): Promise<{ processed: boolean; duplicate?: boolean }> {
    if (await this.repo.hasProcessedEvent(event.eventId)) {
      this.logger.info('Duplicate workflow.completed.v1 ignored via Inbox', {
        eventId: event.eventId,
      });
      return { processed: false, duplicate: true };
    }

    const order = await this.repo.findById(event.payload.orderId);
    if (!order) {
      this.logger.warn('Received workflow.completed.v1 for unknown order', {
        orderId: event.payload.orderId,
      });
      return { processed: false };
    }

    if (!canTransitionOrderStatus(order.status, OrderStatus.COMPLETED)) {
      this.logger.warn('Ignoring workflow.completed.v1 due to order status', {
        orderId: order.id,
        status: order.status,
      });
      return { processed: false };
    }

    await this.repo.transitionOrderWithOutbox({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: OrderStatus.COMPLETED,
      actorId: '00000000-0000-0000-0000-000000000000',
      actorRole: 'WORKFLOW_SERVICE',
      reason: `All ${event.payload.completedJobIds.length} film rolls completed darkroom workflow`,
      processedEventId: event.eventId,
      processedEventType: event.eventType,
    });

    return { processed: true };
  }

  private async relayEvent(event: DomainEventEnvelope<unknown>) {
    try {
      await this.eventBus.publish(event);
      await this.repo.markOutboxPublished(event.eventId);
    } catch (err) {
      this.logger.error('Outbox publish deferred for retry', {
        eventId: event.eventId,
        eventType: event.eventType,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async healthCheck() {
    const [db, mq] = await Promise.all([this.repo.healthCheck(), this.eventBus.healthCheck()]);
    return { database: { status: db }, messaging: { status: mq } };
  }
}
