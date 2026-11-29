import {
  Body,
  Controller,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AuthenticatedActor, UserRole } from '@filmlab/contracts';
import { CurrentUser, JwtAuthGuard, Public, Roles, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware, createBoundedPgPool } from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import { buildHealthPayload } from '@filmlab/observability';

export class CreateDisputeDto {
  @IsOptional() @IsUUID() orderId?: string;
  @IsOptional() @IsUUID() listingId?: string;
  @IsString() @MaxLength(2000) reason!: string;
}

export class ResolveDisputeDto {
  @IsString() @MaxLength(2000) resolution!: string;
}

const PLATFORM_PG_POOL = 'PLATFORM_PG_POOL';

@Injectable()
export class PlatformOperationsService {
  private readonly memDisputes = new Map<string, {
    id: string; orderId?: string | null; listingId?: string | null; reporterId: string; reason: string;
    status: 'OPEN' | 'RESOLVED'; resolution?: string | null; resolvedBy?: string | null; createdAt: string;
  }>();

  constructor(@Inject(PLATFORM_PG_POOL) private readonly pool: Pool | null) {}

  async createDispute(dto: CreateDisputeDto, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO platform_operations.disputes (order_id, listing_id, reporter_id, reason, status)
         VALUES ($1,$2,$3,$4,'OPEN') RETURNING *`,
        [dto.orderId ?? null, dto.listingId ?? null, actor.userId, dto.reason],
      );
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, listingId: r.listing_id, reporterId: r.reporter_id,
        reason: r.reason, status: r.status, resolution: r.resolution, resolvedBy: r.resolved_by,
        createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const dispute = {
      id: randomUUID(), orderId: dto.orderId ?? null, listingId: dto.listingId ?? null,
      reporterId: actor.userId, reason: dto.reason, status: 'OPEN' as const,
      resolution: null, resolvedBy: null, createdAt: new Date().toISOString(),
    };
    this.memDisputes.set(dispute.id, dispute);
    return dispute;
  }

  async resolveDispute(id: string, resolution: string, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE platform_operations.disputes SET status = 'RESOLVED', resolution = $1, resolved_by = $2 WHERE id = $3 RETURNING *`,
        [resolution, actor.userId, id],
      );
      if (!rows[0]) throw new NotFoundException('Dispute not found');
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, listingId: r.listing_id, reporterId: r.reporter_id,
        reason: r.reason, status: r.status, resolution: r.resolution, resolvedBy: r.resolved_by,
        createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const d = this.memDisputes.get(id);
    if (!d) throw new NotFoundException('Dispute not found');
    d.status = 'RESOLVED';
    d.resolution = resolution;
    d.resolvedBy = actor.userId;
    return d;
  }

  async listDisputes() {
    if (this.pool) {
      const { rows } = await this.pool.query('SELECT * FROM platform_operations.disputes ORDER BY created_at DESC LIMIT 100');
      return rows.map((r) => ({
        id: r.id, orderId: r.order_id, listingId: r.listing_id, reporterId: r.reporter_id,
        reason: r.reason, status: r.status, resolution: r.resolution, resolvedBy: r.resolved_by,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memDisputes.values());
  }

  async getOperationalSummary() {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT status, COUNT(*)::int AS cnt FROM platform_operations.disputes GROUP BY status`,
      );
      const map = new Map(rows.map((r) => [r.status, r.cnt]));
      return {
        openDisputes: map.get('OPEN') ?? 0,
        resolvedDisputes: map.get('RESOLVED') ?? 0,
        timestamp: new Date().toISOString(),
      };
    }
    const all = Array.from(this.memDisputes.values());
    return {
      openDisputes: all.filter((d) => d.status === 'OPEN').length,
      resolvedDisputes: all.filter((d) => d.status === 'RESOLVED').length,
      timestamp: new Date().toISOString(),
    };
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }
}

@ApiTags('Platform Operations (Admin)')
@ApiBearerAuth()
@Controller()
export class PlatformOperationsController {
  constructor(private readonly service: PlatformOperationsService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('platform-operations', { database: { status: await this.service.dbHealth() } });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('platform-operations', { database: { status: await this.service.dbHealth() } });
  }

  @Post('api/v1/platform/disputes')
  createDispute(@Body() dto: CreateDisputeDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.service.createDispute(dto, actor);
  }

  @Get('api/v1/platform/disputes')
  @Roles(UserRole.ADMIN)
  listDisputes() {
    return this.service.listDisputes();
  }

  @Patch('api/v1/platform/disputes/:id/resolve')
  @Roles(UserRole.ADMIN)
  resolveDispute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveDisputeDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.service.resolveDispute(id, dto.resolution, actor);
  }

  @Get('api/v1/platform/reports/summary')
  @Roles(UserRole.ADMIN)
  summary() {
    return this.service.getOperationalSummary();
  }
}

export function createPlatformOpsAppModule(options?: { useMemory?: boolean }) {
  const config = loadServiceConfig('platform-operations', 'PLATFORM_OPS_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [PlatformOperationsController],
    providers: [
      PlatformOperationsService,
      {
        provide: PLATFORM_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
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
      { provide: APP_GUARD, useClass: RolesGuard },
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('platform-operations') },
    ],
  })
  class PlatformOpsAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return PlatformOpsAppModule;
}

@Module({ imports: [createPlatformOpsAppModule()] })
export class AppModule {}
