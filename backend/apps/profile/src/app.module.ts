import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { loadServiceConfig } from '@filmlab/configuration';
import { JwtAuthGuard, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware } from '@filmlab/common';
import { PROFILE_REPOSITORY } from './domain/profile.domain';
import {
  InMemoryProfileRepository,
  PrismaProfileRepository,
} from './infrastructure/profile.repository';
import { ProfileService } from './application/profile.service';
import { ProfileController } from './presentation/profile.controller';

export function createProfileAppModule(options?: { useMemory?: boolean }) {
  const config = loadServiceConfig('profile', 'PROFILE_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [ProfileController],
    providers: [
      ProfileService,
      {
        provide: PROFILE_REPOSITORY,
        useFactory: () =>
          useMemory || !config.DATABASE_URL
            ? new InMemoryProfileRepository()
            : new PrismaProfileRepository(config.DATABASE_URL),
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
        useFactory: () => new ProblemDetailsExceptionFilter('profile'),
      },
    ],
  })
  class ProfileAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }

  return ProfileAppModule;
}

@Module({
  imports: [createProfileAppModule()],
})
export class AppModule {}
