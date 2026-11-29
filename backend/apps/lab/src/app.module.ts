import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { loadServiceConfig } from '@filmlab/configuration';
import { JwtAuthGuard, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware } from '@filmlab/common';
import { LAB_REPOSITORY } from './domain/lab.domain';
import { InMemoryLabRepository, PrismaLabRepository } from './infrastructure/lab.repository';
import { LabService } from './application/lab.service';
import { INTERNAL_SECRET_TOKEN, LabController } from './presentation/lab.controller';

export function createLabAppModule(options?: { useMemory?: boolean }) {
  const config = loadServiceConfig('lab', 'LAB_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [LabController],
    providers: [
      LabService,
      {
        provide: LAB_REPOSITORY,
        useFactory: () =>
          useMemory || !config.DATABASE_URL
            ? new InMemoryLabRepository()
            : new PrismaLabRepository(config.DATABASE_URL),
      },
      {
        provide: INTERNAL_SECRET_TOKEN,
        useValue: config.INTERNAL_SERVICE_SECRET,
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
        useFactory: () => new ProblemDetailsExceptionFilter('lab'),
      },
    ],
  })
  class LabAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }

  return LabAppModule;
}

@Module({
  imports: [createLabAppModule()],
})
export class AppModule {}
