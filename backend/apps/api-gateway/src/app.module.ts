import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { loadServiceConfig } from '@filmlab/configuration';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware } from '@filmlab/common';
import { GATEWAY_CONFIG, GatewayController } from './presentation/gateway.controller';

export function createGatewayAppModule(overrides?: Partial<ReturnType<typeof loadServiceConfig>>) {
  const config = {
    ...loadServiceConfig('api-gateway', 'API_GATEWAY_PORT'),
    ...overrides,
  };

  @Module({
    imports: [
      ThrottlerModule.forRoot([
        {
          ttl: 60_000,
          limit: 120,
        },
      ]),
    ],
    controllers: [GatewayController],
    providers: [
      {
        provide: GATEWAY_CONFIG,
        useValue: config,
      },
      {
        provide: APP_GUARD,
        useClass: ThrottlerGuard,
      },
      {
        provide: APP_FILTER,
        useFactory: () => new ProblemDetailsExceptionFilter('api-gateway'),
      },
    ],
  })
  class GatewayAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }

  return GatewayAppModule;
}

@Module({
  imports: [createGatewayAppModule()],
})
export class AppModule {}
