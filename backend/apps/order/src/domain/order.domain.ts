import {
  ALLOWED_ORDER_TRANSITIONS,
  DeliveryMethod,
  DomainEventEnvelope,
  OrderStatus,
  ValidatedLabServiceSnapshot,
} from '@filmlab/contracts';

export interface OrderItemEntity {
  id: string;
  orderId: string;
  labServiceId: string;
  serviceNameSnapshot: string;
  unitPriceVnd: number;
  filmStock: string;
  filmFormat: string;
  processType: string;
  scanResolution: string;
  printOption: string;
  rollLabel: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface OrderHistoryEntity {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actorId: string;
  actorRole: string;
  reason: string | null;
  createdAt: Date;
}

export interface OrderEntity {
  id: string;
  orderCode: string;
  customerId: string;
  labId: string;
  labNameSnapshot: string;
  status: OrderStatus;
  deliveryMethod: DeliveryMethod;
  pickupAddress: string | null;
  notes: string | null;
  totalAmountVnd: number;
  currency: 'VND';
  idempotencyKey: string | null;
  confirmedBy: string | null;
  confirmedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemEntity[];
  history: OrderHistoryEntity[];
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function computeOrderTotalVnd(items: Array<{ unitPriceVnd: number }>): number {
  let total = 0;
  for (const item of items) {
    if (!Number.isInteger(item.unitPriceVnd) || item.unitPriceVnd <= 0) {
      throw new Error(`Invalid integer unitPriceVnd: ${item.unitPriceVnd}`);
    }
    total += item.unitPriceVnd;
  }
  return total;
}

export const ORDER_REPOSITORY = 'ORDER_REPOSITORY';
export const LAB_CLIENT = 'ORDER_LAB_CLIENT';

export interface LabClientPort {
  validateServicesForOrder(
    labId: string,
    serviceIds: string[],
  ): Promise<{ labId: string; labName: string; snapshots: ValidatedLabServiceSnapshot[] }>;
  isLabMember(labId: string, userId: string): Promise<boolean>;
  getUserLabIds(userId: string): Promise<string[]>;
}

export interface OrderRepositoryPort {
  findById(id: string): Promise<OrderEntity | null>;
  findByIdempotencyKey(key: string): Promise<OrderEntity | null>;
  findByCustomer(
    customerId: string,
    page: number,
    limit: number,
  ): Promise<{ items: OrderEntity[]; total: number }>;
  findByLabs(
    labIds: string[],
    params: { page: number; limit: number; status?: OrderStatus },
  ): Promise<{ items: OrderEntity[]; total: number }>;
  createOrderWithOutbox(input: {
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
  }): Promise<OrderEntity>;
  transitionOrderWithOutbox(input: {
    orderId: string;
    fromStatus: OrderStatus;
    toStatus: OrderStatus;
    actorId: string;
    actorRole: string;
    reason?: string;
    outboxEvent?: DomainEventEnvelope<unknown>;
    processedEventId?: string;
    processedEventType?: string;
  }): Promise<OrderEntity>;
  hasProcessedEvent(eventId: string): Promise<boolean>;
  markOutboxPublished(eventId: string): Promise<void>;
  findPendingOutbox(limit?: number): Promise<DomainEventEnvelope<unknown>[]>;
  healthCheck(): Promise<'up' | 'down' | 'memory'>;
}
