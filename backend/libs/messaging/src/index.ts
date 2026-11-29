import amqplib, { ChannelModel, ConfirmChannel, ConsumeMessage } from 'amqplib';
import { randomUUID } from 'node:crypto';
import type { DomainEventEnvelope, DomainEventType } from '@filmlab/contracts';
import { StructuredLogger } from '@filmlab/observability';

export const EVENT_BUS_TOKEN = 'FILMLAB_EVENT_BUS';

export type EventHandler<TPayload = Record<string, unknown>> = (
  event: DomainEventEnvelope<TPayload>,
) => Promise<void>;

export interface EventBusPort {
  publish<TPayload>(event: DomainEventEnvelope<TPayload>): Promise<void>;
  subscribe<TPayload>(
    queueName: string,
    routingKey: DomainEventType,
    handler: EventHandler<TPayload>,
  ): Promise<void>;
  healthCheck(): Promise<'up' | 'down' | 'memory'>;
  close(): Promise<void>;
}

export function createDomainEvent<TPayload>(params: {
  eventType: DomainEventType;
  producer: string;
  aggregateId: string;
  correlationId?: string;
  payload: TPayload;
}): DomainEventEnvelope<TPayload> {
  return {
    eventId: randomUUID(),
    eventType: params.eventType,
    schemaVersion: '1.0',
    timestamp: new Date().toISOString(),
    producer: params.producer,
    correlationId: params.correlationId || randomUUID(),
    aggregateId: params.aggregateId,
    payload: params.payload,
  };
}

/**
 * InMemoryEventBus is explicitly for deterministic unit/integration/E2E testing
 * and offline local development when RabbitMQ is not running.
 */
export class InMemoryEventBus implements EventBusPort {
  private readonly handlers = new Map<string, Array<{ queueName: string; handler: EventHandler<unknown> }>>();
  public readonly publishedEvents: DomainEventEnvelope<unknown>[] = [];

  async publish<TPayload>(event: DomainEventEnvelope<TPayload>): Promise<void> {
    this.publishedEvents.push(event as DomainEventEnvelope<unknown>);
    const subs = this.handlers.get(event.eventType) ?? [];
    for (const sub of subs) {
      await sub.handler(event as DomainEventEnvelope<unknown>);
    }
  }

  async subscribe<TPayload>(
    queueName: string,
    routingKey: DomainEventType,
    handler: EventHandler<TPayload>,
  ): Promise<void> {
    const existing = this.handlers.get(routingKey) ?? [];
    existing.push({ queueName, handler: handler as EventHandler<unknown> });
    this.handlers.set(routingKey, existing);
  }

  async healthCheck(): Promise<'memory'> {
    return 'memory';
  }

  async close(): Promise<void> {
    this.handlers.clear();
  }
}

interface RegisteredSubscription {
  queueName: string;
  routingKey: DomainEventType;
  handler: EventHandler<unknown>;
}

export class RabbitMqEventBus implements EventBusPort {
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;
  private connectingPromise?: Promise<ConfirmChannel>;
  private reconnectTimer?: NodeJS.Timeout;
  private reconnectAttempt = 0;
  private isClosing = false;
  private readonly subscriptions: RegisteredSubscription[] = [];
  private readonly logger: StructuredLogger;
  private readonly dlxName: string;

  constructor(
    private readonly url: string,
    private readonly exchangeName = 'filmlab.events',
    serviceName = 'messaging',
  ) {
    this.logger = new StructuredLogger(serviceName);
    this.dlxName = `${exchangeName}.dlx`;
  }

  private scheduleReconnect(): void {
    if (this.isClosing || this.reconnectTimer) return;
    const delayMs = Math.min(2000, 500 * Math.pow(2, Math.min(this.reconnectAttempt, 2)));
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      void this.reconnectAndRestoreConsumers();
    }, delayMs);
    this.reconnectTimer.unref?.();
  }

  private async reconnectAndRestoreConsumers(): Promise<void> {
    if (this.isClosing) return;
    try {
      const ch = await this.ensureChannel();
      for (const sub of this.subscriptions) {
        await this.attachConsumer(ch, sub);
      }
      this.reconnectAttempt = 0;
      this.logger.info('RabbitMQ connection and consumers restored', {
        consumerCount: this.subscriptions.length,
      });
    } catch (err) {
      this.logger.warn('RabbitMQ reconnect attempt failed; retrying', {
        attempt: this.reconnectAttempt,
        error: err instanceof Error ? err.message : String(err),
      });
      this.scheduleReconnect();
    }
  }

  private async ensureChannel(): Promise<ConfirmChannel> {
    if (this.channel) return this.channel;
    if (this.connectingPromise) return this.connectingPromise;

    this.connectingPromise = (async () => {
      try {
        const conn = await amqplib.connect(this.url);
        conn.on('error', (err) => {
          this.logger.warn('RabbitMQ connection error', { error: err.message });
        });
        conn.on('close', () => {
          this.channel = undefined;
          this.connection = undefined;
          if (!this.isClosing) {
            this.logger.warn('RabbitMQ connection closed; scheduling automatic reconnect');
            this.scheduleReconnect();
          }
        });

        const ch = await conn.createConfirmChannel();
        ch.on('error', (err) => {
          this.logger.warn('RabbitMQ channel error', { error: err.message });
        });
        ch.on('close', () => {
          this.channel = undefined;
        });

        await ch.assertExchange(this.exchangeName, 'topic', { durable: true });
        await ch.assertExchange(this.dlxName, 'topic', { durable: true });
        await ch.prefetch(10);

        this.connection = conn;
        this.channel = ch;
        return ch;
      } finally {
        this.connectingPromise = undefined;
      }
    })();

    return this.connectingPromise;
  }

  private async attachConsumer(ch: ConfirmChannel, sub: RegisteredSubscription): Promise<void> {
    const { queueName, routingKey, handler } = sub;
    const dlqName = `${queueName}.dlq`;

    await ch.assertQueue(dlqName, { durable: true });
    await ch.bindQueue(dlqName, this.dlxName, routingKey);

    await ch.assertQueue(queueName, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': this.dlxName,
        'x-dead-letter-routing-key': routingKey,
      },
    });
    await ch.bindQueue(queueName, this.exchangeName, routingKey);

    await ch.consume(
      queueName,
      async (msg: ConsumeMessage | null) => {
        if (!msg) return;
        let parsed: DomainEventEnvelope<unknown>;
        try {
          parsed = JSON.parse(msg.content.toString('utf8')) as DomainEventEnvelope<unknown>;
          if (!parsed.eventId || !parsed.eventType || !parsed.payload) {
            throw new Error('Invalid event envelope schema');
          }
        } catch (parseErr) {
          this.logger.error('Malformed message rejected to DLQ', {
            queueName,
            error: parseErr instanceof Error ? parseErr.message : String(parseErr),
          });
          ch.nack(msg, false, false);
          return;
        }

        try {
          await handler(parsed);
          ch.ack(msg);
        } catch (err) {
          const retryCount = Number(msg.properties.headers?.['x-retry-count'] ?? 0);
          if (retryCount < 3) {
            this.logger.warn('Transient event processing error; retrying', {
              queueName,
              eventId: parsed.eventId,
              retryCount: retryCount + 1,
            });
            ch.publish(this.exchangeName, routingKey, msg.content, {
              ...msg.properties,
              persistent: true,
              headers: { ...msg.properties.headers, 'x-retry-count': retryCount + 1 },
            });
            ch.ack(msg);
          } else {
            this.logger.error('Max retries exceeded; sending event to DLQ', {
              queueName,
              eventId: parsed.eventId,
              error: err instanceof Error ? err.message : String(err),
            });
            ch.nack(msg, false, false);
          }
        }
      },
      { noAck: false },
    );
  }

  async publish<TPayload>(event: DomainEventEnvelope<TPayload>): Promise<void> {
    const ch = await this.ensureChannel();
    const body = Buffer.from(JSON.stringify(event), 'utf8');
    await new Promise<void>((resolve, reject) => {
      ch.publish(
        this.exchangeName,
        event.eventType,
        body,
        {
          persistent: true,
          contentType: 'application/json',
          messageId: event.eventId,
          correlationId: event.correlationId,
          timestamp: Math.floor(Date.now() / 1000),
          headers: { 'x-retry-count': 0 },
        },
        (err) => (err ? reject(err) : resolve()),
      );
    });
  }

  async subscribe<TPayload>(
    queueName: string,
    routingKey: DomainEventType,
    handler: EventHandler<TPayload>,
  ): Promise<void> {
    const sub: RegisteredSubscription = {
      queueName,
      routingKey,
      handler: handler as EventHandler<unknown>,
    };
    const alreadyRegistered = this.subscriptions.some(
      (s) => s.queueName === queueName && s.routingKey === routingKey,
    );
    if (!alreadyRegistered) {
      this.subscriptions.push(sub);
    }

    try {
      const ch = await this.ensureChannel();
      await this.attachConsumer(ch, sub);
    } catch (err) {
      this.logger.warn('Initial RabbitMQ subscribe deferred; automatic reconnect scheduled', {
        queueName,
        routingKey,
        error: err instanceof Error ? err.message : String(err),
      });
      this.scheduleReconnect();
    }
  }

  async healthCheck(): Promise<'up' | 'down'> {
    try {
      await this.ensureChannel();
      return 'up';
    } catch {
      return 'down';
    }
  }

  async close(): Promise<void> {
    this.isClosing = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    if (this.channel) {
      await this.channel.close().catch(() => undefined);
      this.channel = undefined;
    }
    if (this.connection) {
      await this.connection.close().catch(() => undefined);
      this.connection = undefined;
    }
  }
}
