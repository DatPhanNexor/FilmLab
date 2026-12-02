import { randomUUID } from 'node:crypto';
import {
  Admin,
  Consumer,
  EachMessagePayload,
  Kafka,
  KafkaConfig,
  Partitioners,
  Producer,
  SASLOptions,
  logLevel,
} from 'kafkajs';
import {
  DomainEventEnvelope,
  DomainEventType,
  KAFKA_TOPIC_SPECS,
  KafkaTopicName,
  resolveKafkaDlqTopic,
  resolveKafkaTopic,
} from '@filmlab/contracts';
import type { BaseServiceConfig } from '@filmlab/configuration';
import { StructuredLogger, getTraceContext, redactSensitiveData } from '@filmlab/observability';

export const EVENT_BUS_TOKEN = 'FILMLAB_EVENT_BUS';

export type EventHandler<TPayload = Record<string, unknown>> = (
  event: DomainEventEnvelope<TPayload>,
) => Promise<void>;

export interface EventPublisher {
  publish<TPayload>(event: DomainEventEnvelope<TPayload>): Promise<void>;
}

export interface EventConsumer {
  subscribe<TPayload>(
    subscriptionName: string,
    eventType: DomainEventType,
    handler: EventHandler<TPayload>,
  ): Promise<void>;
}

export interface EventBusMetrics {
  producedCount: number;
  producerErrorCount: number;
  consumedCount: number;
  retryCount: number;
  dlqCount: number;
  consumerGroupId?: string;
}

export interface EventBusPort extends EventPublisher, EventConsumer {
  healthCheck(): Promise<'up' | 'down' | 'memory'>;
  close(): Promise<void>;
  getMetrics?(): EventBusMetrics;
}

export interface DeadLetterRecord {
  dlqTopic: string;
  originalTopic: string;
  consumerGroup: string;
  eventId?: string;
  eventType?: string;
  aggregateId?: string;
  correlationId?: string;
  attemptCount: number;
  failureReason: string;
  failedAt: string;
  sanitizedEnvelope?: unknown;
}

export function createDomainEvent<TPayload>(params: {
  eventType: DomainEventType;
  producer: string;
  aggregateId: string;
  correlationId?: string;
  causationId?: string;
  traceId?: string;
  tenantId?: string;
  partitionKey?: string;
  payload: TPayload;
}): DomainEventEnvelope<TPayload> {
  const trace = getTraceContext();
  const now = new Date().toISOString();
  const correlationId = params.correlationId || trace?.correlationId || randomUUID();
  return {
    eventId: randomUUID(),
    eventType: params.eventType,
    eventVersion: '1.0',
    schemaVersion: '1.0',
    occurredAt: now,
    timestamp: now,
    producer: params.producer,
    correlationId,
    ...(params.causationId ? { causationId: params.causationId } : {}),
    traceId: params.traceId || trace?.requestId || correlationId,
    ...(params.tenantId ? { tenantId: params.tenantId } : {}),
    ...(params.partitionKey ? { partitionKey: params.partitionKey } : {}),
    aggregateId: params.aggregateId,
    payload: params.payload,
  };
}

export function validateEventEnvelope(raw: unknown): DomainEventEnvelope<unknown> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid event envelope: non-object payload');
  }
  const candidate = raw as Partial<DomainEventEnvelope<unknown>>;
  if (
    typeof candidate.eventId !== 'string' ||
    candidate.eventId.length === 0 ||
    typeof candidate.eventType !== 'string' ||
    candidate.eventType.length === 0 ||
    typeof candidate.producer !== 'string' ||
    candidate.producer.length === 0 ||
    typeof candidate.aggregateId !== 'string' ||
    candidate.aggregateId.length === 0 ||
    !candidate.payload ||
    typeof candidate.payload !== 'object'
  ) {
    throw new Error('Invalid event envelope schema');
  }
  return {
    ...candidate,
    eventVersion: candidate.eventVersion ?? candidate.schemaVersion ?? '1.0',
    schemaVersion: '1.0',
    occurredAt: candidate.occurredAt ?? candidate.timestamp ?? new Date().toISOString(),
    timestamp: candidate.timestamp ?? candidate.occurredAt ?? new Date().toISOString(),
    correlationId: candidate.correlationId || candidate.eventId,
  } as DomainEventEnvelope<unknown>;
}

/**
 * InMemoryEventBus is explicitly for deterministic unit/integration/E2E testing
 * and offline local development when Apache Kafka is not running.
 */
export class InMemoryEventBus implements EventBusPort {
  private readonly handlers = new Map<
    string,
    Array<{ subscriptionName: string; handler: EventHandler<unknown> }>
  >();
  public readonly publishedEvents: DomainEventEnvelope<unknown>[] = [];
  public readonly deadLetterEvents: DeadLetterRecord[] = [];
  private producedCount = 0;
  private consumedCount = 0;

  async publish<TPayload>(event: DomainEventEnvelope<TPayload>): Promise<void> {
    this.publishedEvents.push(event as DomainEventEnvelope<unknown>);
    this.producedCount += 1;
    const subs = this.handlers.get(event.eventType) ?? [];
    for (const sub of subs) {
      await sub.handler(event as DomainEventEnvelope<unknown>);
      this.consumedCount += 1;
    }
  }

  async subscribe<TPayload>(
    subscriptionName: string,
    eventType: DomainEventType,
    handler: EventHandler<TPayload>,
  ): Promise<void> {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push({ subscriptionName, handler: handler as EventHandler<unknown> });
    this.handlers.set(eventType, existing);
  }

  async healthCheck(): Promise<'memory'> {
    return 'memory';
  }

  getMetrics(): EventBusMetrics {
    return {
      producedCount: this.producedCount,
      producerErrorCount: 0,
      consumedCount: this.consumedCount,
      retryCount: 0,
      dlqCount: this.deadLetterEvents.length,
      consumerGroupId: 'memory',
    };
  }

  async close(): Promise<void> {
    this.handlers.clear();
  }
}

interface RegisteredKafkaSubscription {
  subscriptionName: string;
  eventType: DomainEventType;
  topic: KafkaTopicName;
  handler: EventHandler<unknown>;
}

export interface KafkaEventBusOptions {
  clientId?: string;
  consumerGroupPrefix?: string;
  replicationFactor?: number;
  ssl?: boolean;
  saslMechanism?: 'plain' | 'scram-sha-256' | 'scram-sha-512';
  saslUsername?: string;
  saslPassword?: string;
  maxRetries?: number;
  baseRetryDelayMs?: number;
  sessionTimeoutMs?: number;
}

export class KafkaEventBus implements EventBusPort {
  private readonly kafka: Kafka;
  private readonly logger: StructuredLogger;
  private readonly consumerGroupId: string;
  private readonly brokers: string[];
  private readonly replicationFactor: number;
  private readonly maxRetries: number;
  private readonly baseRetryDelayMs: number;
  private readonly sessionTimeoutMs: number;

  private admin?: Admin;
  private producer?: Producer;
  private consumer?: Consumer;
  private producerConnectPromise?: Promise<Producer>;
  private topicsProvisioned = false;
  private topicProvisionPromise?: Promise<void>;
  private syncTimer?: NodeJS.Timeout;
  private syncPromise?: Promise<void>;
  private reconnectTimer?: NodeJS.Timeout;
  private reconnectAttempt = 0;
  private isClosing = false;

  private readonly subscriptions: RegisteredKafkaSubscription[] = [];
  private readonly provisionedTopics = new Set<string>();
  private producedCount = 0;
  private producerErrorCount = 0;
  private consumedCount = 0;
  private retryCount = 0;
  private dlqCount = 0;

  constructor(
    brokersInput: string | string[],
    private readonly serviceName = 'messaging',
    options: KafkaEventBusOptions = {},
  ) {
    this.brokers = (Array.isArray(brokersInput) ? brokersInput : brokersInput.split(','))
      .map((b) => b.trim())
      .filter(Boolean);
    if (this.brokers.length === 0) {
      this.brokers = ['localhost:9092'];
    }

    const groupPrefix = options.consumerGroupPrefix || 'filmlab';
    this.consumerGroupId = `${groupPrefix}.${serviceName}.cg`;
    this.replicationFactor = Math.max(1, options.replicationFactor ?? 1);
    this.maxRetries = Math.max(0, options.maxRetries ?? 3);
    this.baseRetryDelayMs = Math.max(25, options.baseRetryDelayMs ?? 150);
    this.sessionTimeoutMs = Math.max(6000, options.sessionTimeoutMs ?? 30000);
    this.logger = new StructuredLogger(serviceName);

    let sasl: SASLOptions | undefined;
    if (options.saslMechanism && options.saslUsername && options.saslPassword) {
      sasl = {
        mechanism: options.saslMechanism,
        username: options.saslUsername,
        password: options.saslPassword,
      } as SASLOptions;
    }

    const kafkaConfig: KafkaConfig = {
      clientId: `${options.clientId || 'filmlab'}-${serviceName}`,
      brokers: this.brokers,
      ssl: options.ssl || undefined,
      sasl,
      connectionTimeout: 5000,
      requestTimeout: 15000,
      retry: {
        initialRetryTime: 250,
        retries: 5,
      },
      logLevel: logLevel.NOTHING,
    };
    this.kafka = new Kafka(kafkaConfig);
  }

  private async getAdmin(): Promise<Admin> {
    if (!this.admin) {
      this.admin = this.kafka.admin();
      await this.admin.connect();
    }
    return this.admin;
  }

  async ensureTopicsExist(topicsToEnsure?: string[]): Promise<void> {
    if (this.isClosing) return;
    if (!topicsToEnsure && this.topicsProvisioned) return;
    if (this.topicProvisionPromise) {
      await this.topicProvisionPromise;
      if (!topicsToEnsure || topicsToEnsure.every((t) => this.provisionedTopics.has(t))) {
        return;
      }
    }

    this.topicProvisionPromise = (async () => {
      const targetTopics = new Set<string>();
      for (const spec of KAFKA_TOPIC_SPECS) {
        targetTopics.add(spec.topic);
        targetTopics.add(spec.dlqTopic);
      }
      for (const t of topicsToEnsure ?? []) {
        targetTopics.add(t);
        if (!t.endsWith('.dlq')) {
          targetTopics.add(`${t}.dlq`);
        }
      }

      const missing = Array.from(targetTopics).filter((t) => !this.provisionedTopics.has(t));
      if (missing.length === 0) {
        this.topicsProvisioned = true;
        return;
      }

      const admin = await this.getAdmin();
      const existing = new Set(await admin.listTopics());
      const toCreate = missing.filter((t) => !existing.has(t));

      if (toCreate.length > 0) {
        const specByTopic = new Map(KAFKA_TOPIC_SPECS.map((s) => [s.topic as string, s]));
        try {
          await admin.createTopics({
            waitForLeaders: true,
            topics: toCreate.map((topic) => {
              const spec = specByTopic.get(topic);
              return {
                topic,
                numPartitions: spec ? spec.partitions : topic.endsWith('.dlq') ? 1 : 3,
                replicationFactor: this.replicationFactor,
              };
            }),
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          // Safe when sibling microservices provision the same topics concurrently on boot
          if (!msg.toLowerCase().includes('already exists')) {
            throw err;
          }
        }
      }

      for (const t of targetTopics) {
        this.provisionedTopics.add(t);
      }
      this.topicsProvisioned = true;
    })().finally(() => {
      this.topicProvisionPromise = undefined;
    });

    await this.topicProvisionPromise;
  }

  private async ensureProducer(): Promise<Producer> {
    if (this.producer) return this.producer;
    if (this.producerConnectPromise) return this.producerConnectPromise;

    this.producerConnectPromise = (async () => {
      const producer = this.kafka.producer({
        allowAutoTopicCreation: false,
        createPartitioner: Partitioners.DefaultPartitioner,
        idempotent: true,
        maxInFlightRequests: 5,
      });
      await producer.connect();
      this.producer = producer;
      return producer;
    })().finally(() => {
      this.producerConnectPromise = undefined;
    });

    return this.producerConnectPromise;
  }

  private scheduleReconnect(): void {
    if (this.isClosing || this.reconnectTimer) return;
    const delayMs = Math.min(3000, 350 * 2 ** Math.min(this.reconnectAttempt, 3));
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      this.syncPromise = this.startOrRefreshConsumer().catch(() => undefined);
    }, delayMs);
    this.reconnectTimer.unref?.();
  }

  private scheduleConsumerSync(): void {
    if (this.isClosing) return;
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
    }
    this.syncTimer = setTimeout(() => {
      this.syncTimer = undefined;
      this.syncPromise = this.startOrRefreshConsumer().catch((err) => {
        this.logger.warn('Kafka consumer startup deferred; automatic reconnect scheduled', {
          consumerGroupId: this.consumerGroupId,
          error: err instanceof Error ? err.message : String(err),
        });
        this.scheduleReconnect();
      });
    }, 25);
    this.syncTimer.unref?.();
  }

  private async startOrRefreshConsumer(): Promise<void> {
    if (this.isClosing || this.subscriptions.length === 0) return;
    const topics = Array.from(new Set(this.subscriptions.map((s) => s.topic)));
    await this.ensureTopicsExist(topics);

    if (this.consumer) {
      await this.consumer.disconnect().catch(() => undefined);
      this.consumer = undefined;
    }

    const consumer = this.kafka.consumer({
      groupId: this.consumerGroupId,
      sessionTimeout: this.sessionTimeoutMs,
      allowAutoTopicCreation: false,
    });

    consumer.on(consumer.events.CRASH, (event) => {
      this.logger.warn('Kafka consumer crashed; scheduling reconnect', {
        consumerGroupId: this.consumerGroupId,
        error: event.payload.error?.message,
      });
      if (!this.isClosing) {
        this.scheduleReconnect();
      }
    });

    await consumer.connect();
    await consumer.subscribe({ topics, fromBeginning: true });
    await consumer.run({
      autoCommit: false,
      eachMessage: async (ctx) => this.processKafkaMessage(consumer, ctx),
    });

    this.consumer = consumer;
    this.reconnectAttempt = 0;
    this.logger.info('Kafka consumer subscribed cleanly', {
      consumerGroupId: this.consumerGroupId,
      topics,
    });
  }

  private async publishDlqRecord(topic: string, record: DeadLetterRecord): Promise<void> {
    const dlqTopic = topic.endsWith('.dlq') ? topic : `${topic}.dlq`;
    await this.ensureTopicsExist([topic, dlqTopic]);
    const producer = await this.ensureProducer();
    await producer.send({
      topic: dlqTopic,
      acks: -1,
      messages: [
        {
          key: record.aggregateId || record.eventId || 'dlq',
          value: JSON.stringify(record),
          headers: {
            'x-dlq-reason': record.failureReason.slice(0, 240),
            'x-consumer-group': this.consumerGroupId,
            'x-retry-count': String(record.attemptCount),
            ...(record.correlationId ? { 'x-correlation-id': record.correlationId } : {}),
            ...(record.eventType ? { 'x-event-type': record.eventType } : {}),
          },
        },
      ],
    });
    this.dlqCount += 1;
  }

  private async commitProcessedOffset(consumer: Consumer, topic: string, partition: number, offset: string): Promise<void> {
    const nextOffset = (BigInt(offset) + 1n).toString();
    await consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
  }

  private async processKafkaMessage(consumer: Consumer, ctx: EachMessagePayload): Promise<void> {
    const { topic, partition, message, heartbeat } = ctx;
    const rawValue = message.value ? message.value.toString('utf8') : '';

    let parsed: DomainEventEnvelope<unknown>;
    try {
      const json = JSON.parse(rawValue);
      parsed = validateEventEnvelope(json);
    } catch (parseErr) {
      const errorReason = parseErr instanceof Error ? parseErr.message : String(parseErr);
      this.logger.error('Malformed Kafka event routed cleanly to DLQ', {
        topic,
        partition,
        offset: message.offset,
        error: errorReason,
      });
      await this.publishDlqRecord(topic, {
        dlqTopic: `${topic}.dlq`,
        originalTopic: topic,
        consumerGroup: this.consumerGroupId,
        attemptCount: 0,
        failureReason: errorReason,
        failedAt: new Date().toISOString(),
        sanitizedEnvelope: '[INVALID_OR_UNPARSEABLE_JSON]',
      });
      await this.commitProcessedOffset(consumer, topic, partition, message.offset);
      return;
    }

    const matchingSubs = this.subscriptions.filter(
      (s) => s.topic === topic && s.eventType === parsed.eventType,
    );
    if (matchingSubs.length === 0) {
      // Other domain event type sharing this bounded-context topic; commit offset cleanly
      await this.commitProcessedOffset(consumer, topic, partition, message.offset);
      return;
    }

    for (const sub of matchingSubs) {
      let attempt = 0;
      let succeeded = false;
      let lastErrorMsg = '';

      while (attempt <= this.maxRetries && !this.isClosing) {
        try {
          await sub.handler(parsed);
          this.consumedCount += 1;
          succeeded = true;
          break;
        } catch (err) {
          lastErrorMsg = err instanceof Error ? err.message : String(err);
          attempt += 1;
          if (attempt <= this.maxRetries && !this.isClosing) {
            this.retryCount += 1;
            const jitterMs = Math.floor(Math.random() * 60);
            const delayMs = this.baseRetryDelayMs * 2 ** (attempt - 1) + jitterMs;
            this.logger.warn('Transient Kafka event processing failure; retrying with backoff', {
              consumerGroupId: this.consumerGroupId,
              topic,
              eventId: parsed.eventId,
              eventType: parsed.eventType,
              attempt,
              delayMs,
              error: lastErrorMsg,
            });
            await heartbeat();
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            await heartbeat();
          }
        }
      }

      if (!succeeded) {
        if (this.isClosing) {
          throw new Error(`Consumer closing before completing event ${parsed.eventId}`);
        }
        this.logger.error('Max Kafka retries exceeded; routing sanitized failure to DLQ', {
          consumerGroupId: this.consumerGroupId,
          topic,
          eventId: parsed.eventId,
          eventType: parsed.eventType,
          attempts: attempt,
          error: lastErrorMsg,
        });
        await this.publishDlqRecord(topic, {
          dlqTopic: `${topic}.dlq`,
          originalTopic: topic,
          consumerGroup: this.consumerGroupId,
          eventId: parsed.eventId,
          eventType: parsed.eventType,
          aggregateId: parsed.aggregateId,
          correlationId: parsed.correlationId,
          attemptCount: attempt,
          failureReason: lastErrorMsg,
          failedAt: new Date().toISOString(),
          sanitizedEnvelope: redactSensitiveData(parsed),
        });
      }
    }

    await this.commitProcessedOffset(consumer, topic, partition, message.offset);
  }

  async publish<TPayload>(event: DomainEventEnvelope<TPayload>): Promise<void> {
    const topic = resolveKafkaTopic(event.eventType);
    try {
      await this.ensureTopicsExist([topic]);
      const producer = await this.ensureProducer();
      const partitionKey = event.partitionKey || event.aggregateId;
      await producer.send({
        topic,
        acks: -1,
        messages: [
          {
            key: partitionKey,
            value: JSON.stringify(event),
            headers: {
              'x-event-id': event.eventId,
              'x-event-type': event.eventType,
              'x-event-version': event.eventVersion ?? event.schemaVersion,
              'x-producer': event.producer,
              'x-correlation-id': event.correlationId,
              ...(event.causationId ? { 'x-causation-id': event.causationId } : {}),
              ...(event.traceId ? { 'x-trace-id': event.traceId } : {}),
              ...(event.tenantId ? { 'x-tenant-id': event.tenantId } : {}),
            },
          },
        ],
      });
      this.producedCount += 1;
    } catch (err) {
      this.producerErrorCount += 1;
      throw err;
    }
  }

  async subscribe<TPayload>(
    subscriptionName: string,
    eventType: DomainEventType,
    handler: EventHandler<TPayload>,
  ): Promise<void> {
    const topic = resolveKafkaTopic(eventType);
    const exists = this.subscriptions.some(
      (s) => s.subscriptionName === subscriptionName && s.eventType === eventType,
    );
    if (!exists) {
      this.subscriptions.push({
        subscriptionName,
        eventType,
        topic,
        handler: handler as EventHandler<unknown>,
      });
    }
    this.scheduleConsumerSync();
  }

  /** Awaits pending initial topic provisioning and debounced consumer subscription (useful in E2E & readiness checks). */
  async waitUntilReady(): Promise<void> {
    if (this.syncTimer && !this.isClosing) {
      clearTimeout(this.syncTimer);
      this.syncTimer = undefined;
      this.syncPromise = this.startOrRefreshConsumer();
    }
    if (this.syncPromise) {
      await this.syncPromise;
    }
  }

  async healthCheck(): Promise<'up' | 'down'> {
    try {
      const admin = await this.getAdmin();
      await admin.fetchTopicMetadata({ topics: [] });
      return 'up';
    } catch {
      return 'down';
    }
  }

  getMetrics(): EventBusMetrics {
    return {
      producedCount: this.producedCount,
      producerErrorCount: this.producerErrorCount,
      consumedCount: this.consumedCount,
      retryCount: this.retryCount,
      dlqCount: this.dlqCount,
      consumerGroupId: this.consumerGroupId,
    };
  }

  async close(): Promise<void> {
    this.isClosing = true;
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = undefined;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    if (this.syncPromise) {
      await this.syncPromise.catch(() => undefined);
    }
    if (this.consumer) {
      await this.consumer.disconnect().catch(() => undefined);
      this.consumer = undefined;
    }
    if (this.producer) {
      await this.producer.disconnect().catch(() => undefined);
      this.producer = undefined;
    }
    if (this.admin) {
      await this.admin.disconnect().catch(() => undefined);
      this.admin = undefined;
    }
  }
}

export function createServiceEventBus(config: BaseServiceConfig, serviceName: string): KafkaEventBus {
  return new KafkaEventBus(config.KAFKA_BROKERS, serviceName, {
    clientId: config.KAFKA_CLIENT_ID,
    consumerGroupPrefix: config.KAFKA_CONSUMER_GROUP_PREFIX,
    replicationFactor: config.KAFKA_REPLICATION_FACTOR,
    ssl: config.KAFKA_SSL,
    saslMechanism: config.KAFKA_SASL_MECHANISM,
    saslUsername: config.KAFKA_SASL_USERNAME,
    saslPassword: config.KAFKA_SASL_PASSWORD,
  });
}

export { resolveKafkaDlqTopic, resolveKafkaTopic };
