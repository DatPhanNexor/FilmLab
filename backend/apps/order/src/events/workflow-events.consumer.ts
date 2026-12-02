import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DOMAIN_EVENTS, WorkflowCompletedPayload } from '@filmlab/contracts';
import { EVENT_BUS_TOKEN, EventBusPort } from '@filmlab/messaging';
import { StructuredLogger } from '@filmlab/observability';
import { OrderService } from '../application/order.service';

@Injectable()
export class OrderWorkflowEventsConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new StructuredLogger('order');

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    private readonly orderService: OrderService,
  ) {}

  async onModuleInit() {
    try {
      await this.eventBus.subscribe<WorkflowCompletedPayload>(
        'order.workflow-completed',
        DOMAIN_EVENTS.WORKFLOW_COMPLETED,
        async (event) => {
          await this.orderService.handleWorkflowCompletedEvent(event);
        },
      );
      this.logger.info('Subscribed to Kafka topic for workflow.completed.v1');
    } catch (err) {
      this.logger.warn('Kafka consumer startup deferred', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async onModuleDestroy() {
    await this.eventBus.close();
  }
}
