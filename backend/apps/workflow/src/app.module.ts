import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { loadServiceConfig } from '@filmlab/configuration';
import { JwtAuthGuard, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware } from '@filmlab/common';
import { EVENT_BUS_TOKEN, EventBusPort, InMemoryEventBus, RabbitMqEventBus } from '@filmlab/messaging';
import {
  WORKFLOW_LAB_CLIENT,
  WORKFLOW_REPOSITORY,
  WorkflowLabClientPort,
} from './domain/workflow.domain';
import {
  HttpWorkflowLabClient,
  InMemoryWorkflowRepository,
  PrismaWorkflowRepository,
} from './infrastructure/workflow.repository';
import { WorkflowService } from './application/workflow.service';
import { WorkflowOrderEventsConsumer } from './events/order-events.consumer';
import { WorkflowController } from './presentation/workflow.controller';

export function createWorkflowAppModule(options?: {
  useMemory?: boolean;
  labClient?: WorkflowLabClientPort;
  eventBus?: EventBusPort;
}) {
  const config = loadServiceConfig('workflow', 'WORKFLOW_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';
  const useMemoryBus = options?.useMemory ?? config.MESSAGING_MODE === 'memory';

  @Module({
    controllers: [WorkflowController],
    providers: [
      WorkflowService,
      WorkflowOrderEventsConsumer,
      {
        provide: WORKFLOW_REPOSITORY,
        useFactory: () =>
          useMemory || !config.DATABASE_URL
            ? new InMemoryWorkflowRepository()
            : new PrismaWorkflowRepository(config.DATABASE_URL),
      },
      {
        provide: WORKFLOW_LAB_CLIENT,
        useFactory: () =>
          options?.labClient ??
          new HttpWorkflowLabClient(config.LAB_SERVICE_URL, config.INTERNAL_SERVICE_SECRET),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (useMemoryBus
            ? new InMemoryEventBus()
            : new RabbitMqEventBus(config.RABBITMQ_URL, config.RABBITMQ_EXCHANGE, 'workflow')),
      },
      {
        provide: APP_GUARD,
        inject: [Reflector],
        useFactory: (reflector: Reflector) =>
          new JwtAuthGuard(reflector, {
            supabaseJwtSecret: config.SUPABASE_JWT_SECRET,
            supabaseJwksUrl: config.SUPABASE_JWKS_URL,
            supabaseIssuer: config.SUPABASE_URL ? `${config.SUPABASE_URL}/auth/v1` : undefined,
            supabaseAudience: config.SUPABASE_AUDIENCE,
            internalServiceSecret: config.INTERNAL_SERVICE_SECRET,
            allowDevJwtFallback: config.ALLOW_DEV_JWT_FALLBACK,
          }),
      },
      {
        provide: APP_GUARD,
        useClass: RolesGuard,
      },
      {
        provide: APP_FILTER,
        useFactory: () => new ProblemDetailsExceptionFilter('workflow'),
      },
    ],
  })
  class WorkflowAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }

  return WorkflowAppModule;
}

@Module({
  imports: [createWorkflowAppModule()],
})
export class AppModule {}
