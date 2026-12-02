import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { DomainEventEnvelope, FilmJobStage } from '@filmlab/contracts';
import { signInternalServiceToken } from '@filmlab/auth';
import { loadPrismaServiceClient } from '@filmlab/common';
import { getTraceContext } from '@filmlab/observability';
import type {
  FilmJob as PrismaFilmJobRow,
  JobHistory as PrismaJobHistoryRow,
  Prisma as WorkflowsPrisma,
  PrismaClient as WorkflowsPrismaClient,
} from '../../../../prisma/workflows/generated/client';
import {
  FilmJobEntity,
  JobHistoryEntity,
  WorkflowLabClientPort,
  WorkflowRepositoryPort,
} from '../domain/workflow.domain';

export class HttpWorkflowLabClient implements WorkflowLabClientPort {
  constructor(
    private readonly labServiceUrl: string,
    private readonly internalSecret: string,
    private readonly timeoutMs = 5000,
  ) {}

  async isLabMember(labId: string, userId: string): Promise<boolean> {
    const trace = getTraceContext();
    const res = await fetch(`${this.labServiceUrl}/internal/labs/${labId}/membership/${userId}`, {
      headers: {
        'x-internal-service-token': signInternalServiceToken('workflow-service', this.internalSecret),
        ...(trace ? { 'x-correlation-id': trace.correlationId, 'x-request-id': trace.requestId } : {}),
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { isMember: boolean };
    return Boolean(body.isMember);
  }
}

export class InMemoryWorkflowRepository implements WorkflowRepositoryPort {
  private readonly jobs = new Map<string, FilmJobEntity>();
  private readonly orderItemIndex = new Set<string>();
  private readonly processedEvents = new Set<string>();
  public readonly outbox = new Map<string, { event: DomainEventEnvelope<unknown>; publishedAt: Date | null }>();

  async findJobsByOrderId(orderId: string): Promise<FilmJobEntity[]> {
    return Array.from(this.jobs.values())
      .filter((j) => j.orderId === orderId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async findJobById(jobId: string): Promise<FilmJobEntity | null> {
    return this.jobs.get(jobId) ?? null;
  }

  async findJobsByLabId(labId: string, stage?: FilmJobStage): Promise<FilmJobEntity[]> {
    return Array.from(this.jobs.values())
      .filter((j) => j.labId === labId && (!stage || j.stage === stage))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async hasProcessedEvent(eventId: string): Promise<boolean> {
    return this.processedEvents.has(eventId);
  }

  async createJobsFromConfirmedOrder(input: {
    eventId: string;
    eventType: string;
    orderId: string;
    orderCode: string;
    customerId: string;
    labId: string;
    confirmedBy: string;
    items: Array<{
      orderItemId: string;
      serviceNameSnapshot: string;
      filmStock: string;
      filmFormat: string;
      processType: string;
      scanResolution: string;
    }>;
  }): Promise<FilmJobEntity[]> {
    const created: FilmJobEntity[] = [];
    const now = new Date();
    for (const item of input.items) {
      if (this.orderItemIndex.has(item.orderItemId)) continue;
      const jobId = randomUUID();
      const history: JobHistoryEntity[] = [
        {
          id: randomUUID(),
          jobId,
          fromStage: null,
          toStage: FilmJobStage.WAITING_FOR_FILM,
          actorId: input.confirmedBy,
          actorRole: 'ORDER_SERVICE',
          note: `Job created from confirmed order ${input.orderCode}`,
          createdAt: now,
        },
      ];
      const job: FilmJobEntity = {
        id: jobId,
        orderId: input.orderId,
        orderCode: input.orderCode,
        orderItemId: item.orderItemId,
        customerId: input.customerId,
        labId: input.labId,
        serviceNameSnapshot: item.serviceNameSnapshot,
        filmStock: item.filmStock,
        filmFormat: item.filmFormat,
        processType: item.processType,
        scanResolution: item.scanResolution,
        stage: FilmJobStage.WAITING_FOR_FILM,
        assignedStaffId: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        history,
      };
      this.jobs.set(job.id, job);
      this.orderItemIndex.add(item.orderItemId);
      created.push(job);
    }
    this.processedEvents.add(input.eventId);
    return created;
  }

  async advanceJobStageWithOutbox(input: {
    jobId: string;
    fromStage: FilmJobStage;
    toStage: FilmJobStage;
    actorId: string;
    actorRole: string;
    note?: string;
    assignedStaffId?: string;
    outboxEvents: DomainEventEnvelope<unknown>[];
  }): Promise<FilmJobEntity> {
    const existing = this.jobs.get(input.jobId);
    if (!existing) throw new Error('Film job not found');
    const now = new Date();
    const historyEntry: JobHistoryEntity = {
      id: randomUUID(),
      jobId: existing.id,
      fromStage: input.fromStage,
      toStage: input.toStage,
      actorId: input.actorId,
      actorRole: input.actorRole,
      note: input.note ?? null,
      createdAt: now,
    };
    const updated: FilmJobEntity = {
      ...existing,
      stage: input.toStage,
      assignedStaffId: input.assignedStaffId ?? existing.assignedStaffId ?? input.actorId,
      completedAt: input.toStage === FilmJobStage.COMPLETED ? now : existing.completedAt,
      updatedAt: now,
      history: [...existing.history, historyEntry],
    };
    this.jobs.set(updated.id, updated);
    for (const evt of input.outboxEvents) {
      this.outbox.set(evt.eventId, { event: evt, publishedAt: null });
    }
    return updated;
  }

  async markOutboxPublished(eventId: string): Promise<void> {
    const rec = this.outbox.get(eventId);
    if (rec) rec.publishedAt = new Date();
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

export class PrismaWorkflowRepository implements WorkflowRepositoryPort {
  private readonly pool: Pool;
  private readonly prisma: WorkflowsPrismaClient;

  constructor(databaseUrl: string) {
    const client = loadPrismaServiceClient<WorkflowsPrismaClient>('workflows', databaseUrl);
    this.pool = client.pool;
    this.prisma = client.prisma;
  }

  private mapJob(row: PrismaFilmJobRow & { history: PrismaJobHistoryRow[] }): FilmJobEntity {
    return {
      ...row,
      stage: row.stage as FilmJobStage,
      history: row.history.map((h) => ({
        ...h,
        fromStage: (h.fromStage as FilmJobStage | null) ?? null,
        toStage: h.toStage as FilmJobStage,
      })),
    };
  }

  async findJobsByOrderId(orderId: string): Promise<FilmJobEntity[]> {
    const rows = await this.prisma.filmJob.findMany({
      where: { orderId },
      include: { history: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.mapJob(r));
  }

  async findJobById(jobId: string): Promise<FilmJobEntity | null> {
    const row = await this.prisma.filmJob.findUnique({
      where: { id: jobId },
      include: { history: { orderBy: { createdAt: 'asc' } } },
    });
    return row ? this.mapJob(row) : null;
  }

  async findJobsByLabId(labId: string, stage?: FilmJobStage): Promise<FilmJobEntity[]> {
    const rows = await this.prisma.filmJob.findMany({
      where: { labId, ...(stage ? { stage } : {}) },
      include: { history: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return rows.map((r) => this.mapJob(r));
  }

  async hasProcessedEvent(eventId: string): Promise<boolean> {
    const found = await this.prisma.processedEvent.findUnique({ where: { eventId } });
    return Boolean(found);
  }

  async createJobsFromConfirmedOrder(input: {
    eventId: string;
    eventType: string;
    orderId: string;
    orderCode: string;
    customerId: string;
    labId: string;
    confirmedBy: string;
    items: Array<{
      orderItemId: string;
      serviceNameSnapshot: string;
      filmStock: string;
      filmFormat: string;
      processType: string;
      scanResolution: string;
    }>;
  }): Promise<FilmJobEntity[]> {
    return this.prisma.$transaction(async (tx: WorkflowsPrisma.TransactionClient) => {
      const created: FilmJobEntity[] = [];
      for (const item of input.items) {
        const job = await tx.filmJob.create({
          data: {
            orderId: input.orderId,
            orderCode: input.orderCode,
            orderItemId: item.orderItemId,
            customerId: input.customerId,
            labId: input.labId,
            serviceNameSnapshot: item.serviceNameSnapshot,
            filmStock: item.filmStock,
            filmFormat: item.filmFormat,
            processType: item.processType,
            scanResolution: item.scanResolution,
            stage: FilmJobStage.WAITING_FOR_FILM,
            history: {
              create: {
                fromStage: null,
                toStage: FilmJobStage.WAITING_FOR_FILM,
                actorId: input.confirmedBy,
                actorRole: 'ORDER_SERVICE',
                note: `Job created from confirmed order ${input.orderCode}`,
              },
            },
          },
          include: { history: { orderBy: { createdAt: 'asc' } } },
        });
        created.push(this.mapJob(job));
      }
      await tx.processedEvent.create({
        data: { eventId: input.eventId, eventType: input.eventType },
      });
      return created;
    });
  }

  async advanceJobStageWithOutbox(input: {
    jobId: string;
    fromStage: FilmJobStage;
    toStage: FilmJobStage;
    actorId: string;
    actorRole: string;
    note?: string;
    assignedStaffId?: string;
    outboxEvents: DomainEventEnvelope<unknown>[];
  }): Promise<FilmJobEntity> {
    return this.prisma.$transaction(async (tx: WorkflowsPrisma.TransactionClient) => {
      const job = await tx.filmJob.update({
        where: { id: input.jobId },
        data: {
          stage: input.toStage,
          assignedStaffId: input.assignedStaffId ?? input.actorId,
          ...(input.toStage === FilmJobStage.COMPLETED ? { completedAt: new Date() } : {}),
          history: {
            create: {
              fromStage: input.fromStage,
              toStage: input.toStage,
              actorId: input.actorId,
              actorRole: input.actorRole,
              note: input.note ?? null,
            },
          },
        },
        include: { history: { orderBy: { createdAt: 'asc' } } },
      });

      for (const evt of input.outboxEvents) {
        await tx.outboxEvent.create({
          data: {
            id: evt.eventId,
            eventType: evt.eventType,
            aggregateId: evt.aggregateId,
            correlationId: evt.correlationId,
            payload: evt as unknown as WorkflowsPrisma.InputJsonValue,
          },
        });
      }

      return this.mapJob(job);
    });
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
