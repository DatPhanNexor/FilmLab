import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { loadServiceConfig } from '@filmlab/configuration';
import { JwtAuthGuard, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware } from '@filmlab/common';
import { EVENT_BUS_TOKEN, EventBusPort, InMemoryEventBus, RabbitMqEventBus } from '@filmlab/messaging';
import { LAB_CLIENT, LabClientPort, ORDER_REPOSITORY } from './domain/order.domain';
import {
  HttpLabClient,
  InMemoryOrderRepository,
  PrismaOrderRepository,
} from './infrastructure/order.repository';
import { OrderService } from './application/order.service';
import { OrderWorkflowEventsConsumer } from './events/workflow-events.consumer';
import { OrderController } from './presentation/order.controller';

export function createOrderAppModule(options?: {
  useMemory?: boolean;
  labClient?: LabClientPort;
  eventBus?: EventBusPort;
}) {
  const config = loadServiceConfig('order', 'ORDER_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';
  const useMemoryBus = options?.useMemory ?? config.MESSAGING_MODE === 'memory';

  @Module({
    controllers: [OrderController],
    providers: [
      OrderService,
      OrderWorkflowEventsConsumer,
      {
        provide: ORDER_REPOSITORY,
        useFactory: () =>
          useMemory || !config.DATABASE_URL
            ? new InMemoryOrderRepository()
            : new PrismaOrderRepository(config.DATABASE_URL),
      },
      {
        provide: LAB_CLIENT,
        useFactory: () =>
          options?.labClient ??
          new HttpLabClient(config.LAB_SERVICE_URL, config.INTERNAL_SERVICE_SECRET),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (useMemoryBus
            ? new InMemoryEventBus()
            : new RabbitMqEventBus(config.RABBITMQ_URL, config.RABBITMQ_EXCHANGE, 'order')),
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
        useFactory: () => new ProblemDetailsExceptionFilter('order'),
      },
    ],
  })
  class OrderAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }

  return OrderAppModule;
}

@Module({
  imports: [createOrderAppModule()],
})
export class AppModule {}
