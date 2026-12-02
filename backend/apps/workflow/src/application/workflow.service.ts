import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  AuthenticatedActor,
  DOMAIN_EVENTS,
  DomainEventEnvelope,
  FilmJobStage,
  OrderConfirmedPayload,
  UserRole,
  WorkflowCompletedPayload,
  WorkflowStageChangedPayload,
} from '@filmlab/contracts';
import { createDomainEvent, EVENT_BUS_TOKEN, EventBusPort } from '@filmlab/messaging';
import { getTraceContext, StructuredLogger } from '@filmlab/observability';
import {
  canTransitionJobStage,
  FilmJobEntity,
  WORKFLOW_LAB_CLIENT,
  WORKFLOW_REPOSITORY,
  WorkflowLabClientPort,
  WorkflowRepositoryPort,
} from '../domain/workflow.domain';

@Injectable()
export class WorkflowService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new StructuredLogger('workflow');
  private outboxTimer?: NodeJS.Timeout;

  constructor(
    @Inject(WORKFLOW_REPOSITORY) private readonly repo: WorkflowRepositoryPort,
    @Inject(WORKFLOW_LAB_CLIENT) private readonly labClient: WorkflowLabClientPort,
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
        this.logger.warn('Workflow outbox sweep deferred', {
          eventId: evt.eventId,
          error: err instanceof Error ? err.message : String(err),
        });
        break;
      }
    }
    return published;
  }

  async handleOrderConfirmedEvent(
    event: DomainEventEnvelope<OrderConfirmedPayload>,
  ): Promise<{ createdCount: number; duplicate?: boolean }> {
    if (await this.repo.hasProcessedEvent(event.eventId)) {
      this.logger.info('Duplicate order.confirmed.v1 ignored via Inbox', {
        eventId: event.eventId,
      });
      return { createdCount: 0, duplicate: true };
    }

    const created = await this.repo.createJobsFromConfirmedOrder({
      eventId: event.eventId,
      eventType: event.eventType,
      orderId: event.payload.orderId,
      orderCode: event.payload.orderCode,
      customerId: event.payload.customerId,
      labId: event.payload.labId,
      confirmedBy: event.payload.confirmedBy,
      items: event.payload.items,
    });

    return { createdCount: created.length };
  }

  async getJobsForOrder(orderId: string, actor: AuthenticatedActor): Promise<FilmJobEntity[]> {
    const jobs = await this.repo.findJobsByOrderId(orderId);
    if (jobs.length === 0) {
      return [];
    }
    const sample = jobs[0];
    if (actor.role !== UserRole.ADMIN && sample.customerId !== actor.userId) {
      const isMember = await this.labClient.isLabMember(sample.labId, actor.userId);
      if (!isMember) {
        throw new ForbiddenException('Not authorized to view workflow for this order');
      }
    }
    return jobs;
  }

  async getJobHistory(jobId: string, actor: AuthenticatedActor) {
    const job = await this.repo.findJobById(jobId);
    if (!job) {
      throw new NotFoundException(`Film job ${jobId} not found`);
    }
    if (actor.role !== UserRole.ADMIN && job.customerId !== actor.userId) {
      const isMember = await this.labClient.isLabMember(job.labId, actor.userId);
      if (!isMember) {
        throw new ForbiddenException('Not authorized to view this film job history');
      }
    }
    return {
      jobId: job.id,
      orderId: job.orderId,
      currentStage: job.stage,
      history: job.history,
    };
  }

  async getLabWorkflow(labId: string, actor: AuthenticatedActor, stage?: FilmJobStage) {
    if (actor.role !== UserRole.ADMIN) {
      if (actor.role !== UserRole.LAB_OWNER && actor.role !== UserRole.STAFF) {
        throw new ForbiddenException('Only Lab Owner, Staff, or ADMIN can view lab workflow');
      }
      const isMember = await this.labClient.isLabMember(labId, actor.userId);
      if (!isMember) {
        throw new ForbiddenException('Cross-tenant access denied: you are not assigned to this lab');
      }
    }
    return this.repo.findJobsByLabId(labId, stage);
  }

  async advanceJobStage(
    jobId: string,
    targetStage: FilmJobStage,
    actor: AuthenticatedActor,
    note?: string,
  ): Promise<FilmJobEntity> {
    const job = await this.repo.findJobById(jobId);
    if (!job) {
      throw new NotFoundException(`Film job ${jobId} not found`);
    }

    if (actor.role !== UserRole.ADMIN) {
      if (actor.role !== UserRole.LAB_OWNER && actor.role !== UserRole.STAFF) {
        throw new ForbiddenException('Only Lab Owner, Staff, or ADMIN may update film job stage');
      }
      const isMember = await this.labClient.isLabMember(job.labId, actor.userId);
      if (!isMember) {
        throw new ForbiddenException('Cross-tenant action denied: job belongs to another Film Lab');
      }
    }

    if (!canTransitionJobStage(job.stage, targetStage)) {
      throw new ConflictException(
        `Invalid workflow stage transition from ${job.stage} to ${targetStage}`,
      );
    }

    const correlationId = getTraceContext()?.correlationId;
    const stageChangedEvent = createDomainEvent<WorkflowStageChangedPayload>({
      eventType: DOMAIN_EVENTS.WORKFLOW_STAGE_CHANGED,
      producer: 'workflow-service',
      aggregateId: job.id,
      partitionKey: job.orderId,
      tenantId: job.labId,
      correlationId,
      payload: {
        jobId: job.id,
        orderId: job.orderId,
        orderItemId: job.orderItemId,
        labId: job.labId,
        customerId: job.customerId,
        fromStage: job.stage,
        toStage: targetStage,
        updatedBy: actor.userId,
        note,
      },
    });

    const outboxEvents: DomainEventEnvelope<unknown>[] = [stageChangedEvent];

    // Check if completing this job completes ALL jobs belonging to the order
    let workflowCompletedEvent: DomainEventEnvelope<WorkflowCompletedPayload> | undefined;
    if (targetStage === FilmJobStage.COMPLETED) {
      const siblingJobs = await this.repo.findJobsByOrderId(job.orderId);
      const allOthersCompleted = siblingJobs
        .filter((j) => j.id !== job.id)
        .every((j) => j.stage === FilmJobStage.COMPLETED);

      if (allOthersCompleted) {
        workflowCompletedEvent = createDomainEvent<WorkflowCompletedPayload>({
          eventType: DOMAIN_EVENTS.WORKFLOW_COMPLETED,
          producer: 'workflow-service',
          aggregateId: job.orderId,
          correlationId,
          payload: {
            orderId: job.orderId,
            labId: job.labId,
            customerId: job.customerId,
            completedJobIds: siblingJobs.map((j) => j.id),
            completedAt: new Date().toISOString(),
          },
        });
        outboxEvents.push(workflowCompletedEvent);
      }
    }

    const updated = await this.repo.advanceJobStageWithOutbox({
      jobId: job.id,
      fromStage: job.stage,
      toStage: targetStage,
      actorId: actor.userId,
      actorRole: actor.role,
      note,
      assignedStaffId: actor.userId,
      outboxEvents,
    });

    for (const evt of outboxEvents) {
      try {
        await this.eventBus.publish(evt);
        await this.repo.markOutboxPublished(evt.eventId);
      } catch (err) {
        this.logger.error('Workflow outbox publish deferred for retry', {
          eventId: evt.eventId,
          eventType: evt.eventType,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return updated;
  }

  async healthCheck() {
    const [db, mq] = await Promise.all([this.repo.healthCheck(), this.eventBus.healthCheck()]);
    return { database: { status: db }, messaging: { status: mq } };
  }
}
