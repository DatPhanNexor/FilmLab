import {
  ALLOWED_JOB_STAGE_TRANSITIONS,
  DomainEventEnvelope,
  FilmJobStage,
} from '@filmlab/contracts';

export interface JobHistoryEntity {
  id: string;
  jobId: string;
  fromStage: FilmJobStage | null;
  toStage: FilmJobStage;
  actorId: string;
  actorRole: string;
  note: string | null;
  createdAt: Date;
}

export interface FilmJobEntity {
  id: string;
  orderId: string;
  orderCode: string;
  orderItemId: string;
  customerId: string;
  labId: string;
  serviceNameSnapshot: string;
  filmStock: string;
  filmFormat: string;
  processType: string;
  scanResolution: string;
  stage: FilmJobStage;
  assignedStaffId: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  history: JobHistoryEntity[];
}

export function canTransitionJobStage(from: FilmJobStage, to: FilmJobStage): boolean {
  return ALLOWED_JOB_STAGE_TRANSITIONS[from].includes(to);
}

export const WORKFLOW_REPOSITORY = 'WORKFLOW_REPOSITORY';
export const WORKFLOW_LAB_CLIENT = 'WORKFLOW_LAB_CLIENT';

export interface WorkflowLabClientPort {
  isLabMember(labId: string, userId: string): Promise<boolean>;
}

export interface WorkflowRepositoryPort {
  findJobsByOrderId(orderId: string): Promise<FilmJobEntity[]>;
  findJobById(jobId: string): Promise<FilmJobEntity | null>;
  findJobsByLabId(labId: string, stage?: FilmJobStage): Promise<FilmJobEntity[]>;
  hasProcessedEvent(eventId: string): Promise<boolean>;
  createJobsFromConfirmedOrder(input: {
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
  }): Promise<FilmJobEntity[]>;
  advanceJobStageWithOutbox(input: {
    jobId: string;
    fromStage: FilmJobStage;
    toStage: FilmJobStage;
    actorId: string;
    actorRole: string;
    note?: string;
    assignedStaffId?: string;
    outboxEvents: DomainEventEnvelope<unknown>[];
  }): Promise<FilmJobEntity>;
  markOutboxPublished(eventId: string): Promise<void>;
  findPendingOutbox(limit?: number): Promise<DomainEventEnvelope<unknown>[]>;
  healthCheck(): Promise<'up' | 'down' | 'memory'>;
}
