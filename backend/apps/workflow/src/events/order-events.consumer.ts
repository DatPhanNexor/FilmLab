import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DOMAIN_EVENTS, OrderConfirmedPayload } from '@filmlab/contracts';
import { EVENT_BUS_TOKEN, EventBusPort } from '@filmlab/messaging';
import { StructuredLogger } from '@filmlab/observability';
import { WorkflowService } from '../application/workflow.service';

@Injectable()
export class WorkflowOrderEventsConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new StructuredLogger('workflow');

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    private readonly workflowService: WorkflowService,
  ) {}

  async onModuleInit() {
    try {
      await this.eventBus.subscribe<OrderConfirmedPayload>(
        'workflow.order-confirmed',
        DOMAIN_EVENTS.ORDER_CONFIRMED,
        async (event) => {
          await this.workflowService.handleOrderConfirmedEvent(event);
        },
      );
      this.logger.info('Subscribed to Kafka topic for order.confirmed.v1');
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
