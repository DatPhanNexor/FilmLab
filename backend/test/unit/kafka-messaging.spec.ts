import {
  ALLOWED_JOB_STAGE_TRANSITIONS,
  ALLOWED_ORDER_TRANSITIONS,
  DOMAIN_EVENTS,
  KAFKA_TOPICS,
  KAFKA_TOPIC_SPECS,
  resolveKafkaDlqTopic,
  resolveKafkaTopic,
} from '@filmlab/contracts';
import { createDomainEvent, InMemoryEventBus, validateEventEnvelope } from '@filmlab/messaging';

describe('Kafka Contracts, Topic Registry & Envelope Validation', () => {
  it('maps every domain event to a bounded-context topic and paired DLQ topic', () => {
    for (const evtType of Object.values(DOMAIN_EVENTS)) {
      const topic = resolveKafkaTopic(evtType);
      const dlq = resolveKafkaDlqTopic(topic);
      expect(topic).toMatch(/^filmlab\.[a-z.]+\.events\.v1$/);
      expect(dlq).toBe(`${topic}.dlq`);
      expect(KAFKA_TOPIC_SPECS.some((s) => s.topic === topic && s.dlqTopic === dlq && s.partitions >= 3)).toBe(true);
    }
    expect(resolveKafkaTopic(DOMAIN_EVENTS.ORDER_CONFIRMED)).toBe(KAFKA_TOPICS.ORDER_EVENTS);
    expect(resolveKafkaTopic(DOMAIN_EVENTS.COMMUNITY_KNOWLEDGE_PUBLISHED)).toBe(KAFKA_TOPICS.AI_KNOWLEDGE_EVENTS);
  });

  it('constructs standardized event envelopes and rejects malformed schemas cleanly', () => {
    const env = createDomainEvent({
      eventType: DOMAIN_EVENTS.WORKFLOW_STAGE_CHANGED,
      producer: 'workflow-service',
      aggregateId: 'job-123',
      partitionKey: 'order-999',
      tenantId: 'lab-1',
      causationId: 'evt-root',
      payload: { toStage: 'DEVELOPING' },
    });
    expect(env.eventVersion).toBe('1.0');
    expect(env.schemaVersion).toBe('1.0');
    expect(env.occurredAt).toBeTruthy();
    expect(env.partitionKey).toBe('order-999');
    expect(env.tenantId).toBe('lab-1');
    expect(env.causationId).toBe('evt-root');

    const validated = validateEventEnvelope(env);
    expect(validated.eventId).toBe(env.eventId);

    expect(() => validateEventEnvelope(null)).toThrow();
    expect(() => validateEventEnvelope({ eventType: 'order.created.v1' })).toThrow();
  });

  it('tracks InMemoryEventBus metrics and retains domain state-machine invariants', async () => {
    const bus = new InMemoryEventBus();
    let seen = 0;
    await bus.subscribe('test.sub', DOMAIN_EVENTS.ORDER_CREATED, async () => {
      seen += 1;
    });
    await bus.publish(
      createDomainEvent({
        eventType: DOMAIN_EVENTS.ORDER_CREATED,
        producer: 'order-service',
        aggregateId: 'ord-1',
        payload: { totalAmountVnd: 75000 },
      }),
    );
    expect(seen).toBe(1);
    expect(bus.getMetrics().producedCount).toBe(1);
    expect(bus.getMetrics().consumedCount).toBe(1);
    expect(ALLOWED_ORDER_TRANSITIONS.CONFIRMED).toEqual(['COMPLETED']);
    expect(ALLOWED_JOB_STAGE_TRANSITIONS.QC).toEqual(['COMPLETED']);
  });
});
