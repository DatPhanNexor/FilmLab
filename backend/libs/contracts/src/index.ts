export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  LAB_OWNER = 'LAB_OWNER',
  STAFF = 'STAFF',
  EXPERT = 'EXPERT',
  DELIVERY_PARTNER = 'DELIVERY_PARTNER',
  ADMIN = 'ADMIN',
}

export enum LabStatus {
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export enum LabStaffRole {
  LAB_OWNER = 'LAB_OWNER',
  STAFF = 'STAFF',
}

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export enum DeliveryMethod {
  DROP_OFF = 'DROP_OFF',
  PICKUP = 'PICKUP',
}

export enum FilmJobStage {
  WAITING_FOR_FILM = 'WAITING_FOR_FILM',
  RECEIVED = 'RECEIVED',
  DEVELOPING = 'DEVELOPING',
  WASHING = 'WASHING',
  DRYING = 'DRYING',
  SCANNING = 'SCANNING',
  QC = 'QC',
  COMPLETED = 'COMPLETED',
}

export const FILM_JOB_STAGE_ORDER: readonly FilmJobStage[] = [
  FilmJobStage.WAITING_FOR_FILM,
  FilmJobStage.RECEIVED,
  FilmJobStage.DEVELOPING,
  FilmJobStage.WASHING,
  FilmJobStage.DRYING,
  FilmJobStage.SCANNING,
  FilmJobStage.QC,
  FilmJobStage.COMPLETED,
] as const;

export const ALLOWED_ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.REJECTED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.COMPLETED],
  [OrderStatus.REJECTED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.COMPLETED]: [],
};

export const ALLOWED_JOB_STAGE_TRANSITIONS: Readonly<Record<FilmJobStage, readonly FilmJobStage[]>> = {
  [FilmJobStage.WAITING_FOR_FILM]: [FilmJobStage.RECEIVED],
  [FilmJobStage.RECEIVED]: [FilmJobStage.DEVELOPING],
  [FilmJobStage.DEVELOPING]: [FilmJobStage.WASHING],
  [FilmJobStage.WASHING]: [FilmJobStage.DRYING],
  [FilmJobStage.DRYING]: [FilmJobStage.SCANNING],
  [FilmJobStage.SCANNING]: [FilmJobStage.QC],
  [FilmJobStage.QC]: [FilmJobStage.COMPLETED],
  [FilmJobStage.COMPLETED]: [],
};

export interface AuthenticatedActor {
  userId: string;
  email: string;
  role: UserRole;
  fullName?: string;
  labIds?: string[];
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errorCode: string;
  requestId: string;
  timestamp: string;
  errors?: Array<{ field?: string; message: string }>;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ValidatedLabServiceSnapshot {
  labId: string;
  labName: string;
  serviceId: string;
  serviceName: string;
  filmFormat: string;
  processType: string;
  scanResolution: string;
  printOption: string;
  unitPriceVnd: number;
  turnaroundHours: number;
}

export const DOMAIN_EVENTS = {
  ORDER_CREATED: 'order.created.v1',
  ORDER_CONFIRMED: 'order.confirmed.v1',
  ORDER_CANCELLED: 'order.cancelled.v1',
  WORKFLOW_STAGE_CHANGED: 'workflow.stage-changed.v1',
  WORKFLOW_COMPLETED: 'workflow.completed.v1',
  MEDIA_UPLOADED: 'media.uploaded.v1',
  MEDIA_READY: 'media.ready.v1',
  PAYMENT_COMPLETED: 'payment.completed.v1',
  PAYMENT_FAILED: 'payment.failed.v1',
  LOGISTICS_STATUS_CHANGED: 'logistics.status-changed.v1',
  REVIEW_CREATED: 'review.created.v1',
  COMMUNITY_KNOWLEDGE_PUBLISHED: 'community.knowledge-published.v1',
  AI_SCAN_QUALITY_CHECKED: 'ai.scan-quality-checked.v1',
} as const;

export type DomainEventType = (typeof DOMAIN_EVENTS)[keyof typeof DOMAIN_EVENTS];

export const KAFKA_TOPICS = {
  ORDER_EVENTS: 'filmlab.order.events.v1',
  WORKFLOW_EVENTS: 'filmlab.workflow.events.v1',
  MEDIA_EVENTS: 'filmlab.media.events.v1',
  PAYMENT_EVENTS: 'filmlab.payment.events.v1',
  LOGISTICS_EVENTS: 'filmlab.logistics.events.v1',
  REVIEW_EVENTS: 'filmlab.review.events.v1',
  AI_KNOWLEDGE_EVENTS: 'filmlab.ai.knowledge.events.v1',
} as const;

export type KafkaTopicName = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

export const EVENT_TYPE_TO_KAFKA_TOPIC: Readonly<Record<DomainEventType, KafkaTopicName>> = {
  [DOMAIN_EVENTS.ORDER_CREATED]: KAFKA_TOPICS.ORDER_EVENTS,
  [DOMAIN_EVENTS.ORDER_CONFIRMED]: KAFKA_TOPICS.ORDER_EVENTS,
  [DOMAIN_EVENTS.ORDER_CANCELLED]: KAFKA_TOPICS.ORDER_EVENTS,
  [DOMAIN_EVENTS.WORKFLOW_STAGE_CHANGED]: KAFKA_TOPICS.WORKFLOW_EVENTS,
  [DOMAIN_EVENTS.WORKFLOW_COMPLETED]: KAFKA_TOPICS.WORKFLOW_EVENTS,
  [DOMAIN_EVENTS.MEDIA_UPLOADED]: KAFKA_TOPICS.MEDIA_EVENTS,
  [DOMAIN_EVENTS.MEDIA_READY]: KAFKA_TOPICS.MEDIA_EVENTS,
  [DOMAIN_EVENTS.PAYMENT_COMPLETED]: KAFKA_TOPICS.PAYMENT_EVENTS,
  [DOMAIN_EVENTS.PAYMENT_FAILED]: KAFKA_TOPICS.PAYMENT_EVENTS,
  [DOMAIN_EVENTS.LOGISTICS_STATUS_CHANGED]: KAFKA_TOPICS.LOGISTICS_EVENTS,
  [DOMAIN_EVENTS.REVIEW_CREATED]: KAFKA_TOPICS.REVIEW_EVENTS,
  [DOMAIN_EVENTS.COMMUNITY_KNOWLEDGE_PUBLISHED]: KAFKA_TOPICS.AI_KNOWLEDGE_EVENTS,
  [DOMAIN_EVENTS.AI_SCAN_QUALITY_CHECKED]: KAFKA_TOPICS.AI_KNOWLEDGE_EVENTS,
};

export interface KafkaTopicSpec {
  topic: KafkaTopicName;
  dlqTopic: `${KafkaTopicName}.dlq`;
  partitions: number;
  retentionMs: number;
  partitionKeyStrategy: string;
}

export const KAFKA_TOPIC_SPECS: readonly KafkaTopicSpec[] = [
  {
    topic: KAFKA_TOPICS.ORDER_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.ORDER_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 7 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'orderId',
  },
  {
    topic: KAFKA_TOPICS.WORKFLOW_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.WORKFLOW_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 7 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'orderId',
  },
  {
    topic: KAFKA_TOPICS.MEDIA_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.MEDIA_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 7 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'orderId_or_assetId',
  },
  {
    topic: KAFKA_TOPICS.PAYMENT_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.PAYMENT_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 14 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'orderId_or_paymentId',
  },
  {
    topic: KAFKA_TOPICS.LOGISTICS_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.LOGISTICS_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 7 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'orderId_or_shipmentId',
  },
  {
    topic: KAFKA_TOPICS.REVIEW_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.REVIEW_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 7 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'targetId',
  },
  {
    topic: KAFKA_TOPICS.AI_KNOWLEDGE_EVENTS,
    dlqTopic: `${KAFKA_TOPICS.AI_KNOWLEDGE_EVENTS}.dlq`,
    partitions: 3,
    retentionMs: 14 * 24 * 60 * 60 * 1000,
    partitionKeyStrategy: 'sourceId_or_assetId',
  },
] as const;

export function resolveKafkaTopic(eventType: DomainEventType): KafkaTopicName {
  return EVENT_TYPE_TO_KAFKA_TOPIC[eventType];
}

export function resolveKafkaDlqTopic(topic: KafkaTopicName): `${KafkaTopicName}.dlq` {
  return `${topic}.dlq`;
}

export interface DomainEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: DomainEventType;
  eventVersion?: string;
  schemaVersion: '1.0';
  occurredAt?: string;
  timestamp: string;
  producer: string;
  correlationId: string;
  causationId?: string;
  traceId?: string;
  tenantId?: string;
  partitionKey?: string;
  aggregateId: string;
  payload: TPayload;
}

export interface OrderCreatedPayload {
  orderId: string;
  orderCode: string;
  customerId: string;
  labId: string;
  totalAmountVnd: number;
  currency: 'VND';
  itemCount: number;
}

export interface OrderConfirmedItemPayload {
  orderItemId: string;
  labServiceId: string;
  serviceNameSnapshot: string;
  filmStock: string;
  filmFormat: string;
  processType: string;
  scanResolution: string;
}

export interface OrderConfirmedPayload {
  orderId: string;
  orderCode: string;
  customerId: string;
  labId: string;
  confirmedBy: string;
  items: OrderConfirmedItemPayload[];
}

export interface OrderCancelledPayload {
  orderId: string;
  orderCode: string;
  customerId: string;
  labId: string;
  cancelledBy: string;
  finalStatus: OrderStatus.CANCELLED | OrderStatus.REJECTED;
  reason?: string;
}

export interface WorkflowStageChangedPayload {
  jobId: string;
  orderId: string;
  orderItemId: string;
  labId: string;
  customerId: string;
  fromStage: FilmJobStage;
  toStage: FilmJobStage;
  updatedBy: string;
  note?: string;
}

export interface WorkflowCompletedPayload {
  orderId: string;
  labId: string;
  customerId: string;
  completedJobIds: string[];
  completedAt: string;
}
