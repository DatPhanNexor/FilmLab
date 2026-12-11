import {
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  OnModuleDestroy,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AuthenticatedActor, DOMAIN_EVENTS, UserRole } from '@filmlab/contracts';
import { CurrentUser, JwtAuthGuard, Public, Roles, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware, createBoundedPgPool } from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import {
  createDomainEvent,
  createServiceEventBus,
  EVENT_BUS_TOKEN,
  EventBusPort,
  InMemoryEventBus,
} from '@filmlab/messaging';
import { buildHealthPayload } from '@filmlab/observability';

export class CreateReviewDto {
  @IsIn(['LAB', 'SERVICE', 'SELLER']) targetType!: string;
  @IsUUID() targetId!: string;
  @IsOptional() @IsUUID() orderId?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MaxLength(2000) comment?: string;
}

export class ReplyReviewDto {
  @IsString() @MaxLength(1500) reply!: string;
}

export class ModerateReviewDto {
  @IsIn(['PUBLISHED', 'HIDDEN']) status!: 'PUBLISHED' | 'HIDDEN';
}

const REVIEW_PG_POOL = 'REVIEW_PG_POOL';

@Injectable()
export class ReviewService implements OnModuleDestroy {
  private readonly memReviews = new Map<string, {
    id: string; targetType: string; targetId: string; orderId?: string | null;
    reviewerId: string; rating: number; comment?: string | null; reply?: string | null;
    reportCount: number; status: 'PUBLISHED' | 'HIDDEN'; createdAt: string;
  }>();

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    @Inject(REVIEW_PG_POOL) private readonly pool: Pool | null,
  ) {}

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  async createReview(dto: CreateReviewDto, actor: AuthenticatedActor) {
    let review: {
      id: string; targetType: string; targetId: string; orderId?: string | null;
      reviewerId: string; rating: number; comment?: string | null; reply?: string | null;
      reportCount: number; status: 'PUBLISHED' | 'HIDDEN'; createdAt: string;
    };
    if (this.pool) {
      const existing = await this.pool.query(
        `SELECT id FROM reviews.reviews WHERE reviewer_id = $1 AND target_id = $2 AND order_id IS NOT DISTINCT FROM $3`,
        [actor.userId, dto.targetId, dto.orderId ?? null],
      );
      if (existing.rows.length > 0) {
        throw new ConflictException('Review already submitted for this order/target');
      }
      const { rows } = await this.pool.query(
        `INSERT INTO reviews.reviews (target_type, target_id, order_id, reviewer_id, rating, comment)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [dto.targetType, dto.targetId, dto.orderId ?? null, actor.userId, dto.rating, dto.comment ?? null],
      );
      const r = rows[0];
      review = {
        id: r.id, targetType: r.target_type, targetId: r.target_id, orderId: r.order_id,
        reviewerId: r.reviewer_id, rating: r.rating, comment: r.comment,
        reply: r.reply ?? null, reportCount: Number(r.report_count ?? 0),
        status: (r.status === 'HIDDEN' ? 'HIDDEN' : 'PUBLISHED') as 'PUBLISHED' | 'HIDDEN',
        createdAt: new Date(r.created_at).toISOString(),
      };
    } else {
      const dup = Array.from(this.memReviews.values()).find(
        (r) => r.reviewerId === actor.userId && r.targetId === dto.targetId && r.orderId === (dto.orderId ?? null),
      );
      if (dup) throw new ConflictException('Review already submitted for this order/target');
      review = {
        id: randomUUID(), targetType: dto.targetType, targetId: dto.targetId, orderId: dto.orderId ?? null,
        reviewerId: actor.userId, rating: dto.rating, comment: dto.comment ?? null,
        reply: null, reportCount: 0, status: 'PUBLISHED', createdAt: new Date().toISOString(),
      };
      this.memReviews.set(review.id, review);
    }

    await this.eventBus.publish(
      createDomainEvent({
        eventType: DOMAIN_EVENTS.REVIEW_CREATED,
        producer: 'review-service',
        aggregateId: review.id,
        partitionKey: review.targetId,
        payload: { reviewId: review.id, targetType: review.targetType, targetId: review.targetId, rating: review.rating },
      }),
    );
    return review;
  }

  async listByTarget(targetId: string) {
    let items: Array<{ id: string; rating: number; [k: string]: unknown }>;
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM reviews.reviews WHERE target_id = $1 AND status = 'PUBLISHED' ORDER BY created_at DESC LIMIT 100`,
        [targetId],
      );
      items = rows.map((r) => ({
        id: r.id, targetType: r.target_type, targetId: r.target_id, orderId: r.order_id,
        reviewerId: r.reviewer_id, rating: r.rating, comment: r.comment,
        reply: r.reply ?? null, reportCount: Number(r.report_count ?? 0), status: r.status,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    } else {
      items = Array.from(this.memReviews.values()).filter((r) => r.targetId === targetId && r.status === 'PUBLISHED');
    }
    const avg = items.length ? Number((items.reduce((s, r) => s + r.rating, 0) / items.length).toFixed(2)) : 0;
    return { targetId, count: items.length, ratingAvg: avg, items };
  }

  async replyToReview(id: string, reply: string, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE reviews.reviews SET reply = $1, replied_by = $2, replied_at = NOW() WHERE id = $3 RETURNING *`,
        [reply, actor.userId, id],
      );
      if (!rows[0]) throw new NotFoundException('Review not found');
      const r = rows[0];
      return { id: r.id, reply: r.reply, status: r.status };
    }
    const found = this.memReviews.get(id);
    if (!found) throw new NotFoundException('Review not found');
    found.reply = reply;
    return { id: found.id, reply: found.reply, status: found.status };
  }

  async reportReview(id: string) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE reviews.reviews SET report_count = report_count + 1 WHERE id = $1 RETURNING *`,
        [id],
      );
      if (!rows[0]) throw new NotFoundException('Review not found');
      return { id: rows[0].id, reportCount: rows[0].report_count, status: rows[0].status };
    }
    const found = this.memReviews.get(id);
    if (!found) throw new NotFoundException('Review not found');
    found.reportCount += 1;
    return { id: found.id, reportCount: found.reportCount, status: found.status };
  }

  async moderateReview(id: string, status: 'PUBLISHED' | 'HIDDEN') {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE reviews.reviews SET status = $1 WHERE id = $2 RETURNING *`,
        [status, id],
      );
      if (!rows[0]) throw new NotFoundException('Review not found');
      return { id: rows[0].id, status: rows[0].status };
    }
    const found = this.memReviews.get(id);
    if (!found) throw new NotFoundException('Review not found');
    found.status = status;
    return { id: found.id, status: found.status };
  }

  async listForModeration() {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM reviews.reviews ORDER BY report_count DESC, created_at DESC LIMIT 100`,
      );
      return rows.map((r) => ({
        id: r.id, targetType: r.target_type, targetId: r.target_id, reviewerId: r.reviewer_id,
        rating: r.rating, comment: r.comment, reply: r.reply ?? null,
        reportCount: Number(r.report_count ?? 0), status: r.status,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memReviews.values()).sort((a, b) => b.reportCount - a.reportCount);
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }

  async messagingHealth(): Promise<'up' | 'down' | 'memory'> {
    return this.eventBus.healthCheck();
  }
}

@ApiTags('Reviews')
@Controller()
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('review', {
      database: { status: await this.reviewService.dbHealth() },
      messaging: { status: await this.reviewService.messagingHealth() },
    });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('review', {
      database: { status: await this.reviewService.dbHealth() },
      messaging: { status: await this.reviewService.messagingHealth() },
    });
  }

  @Public() @Get('api/v1/reviews')
  list(@Query('targetId', ParseUUIDPipe) targetId: string) {
    return this.reviewService.listByTarget(targetId);
  }

  @ApiBearerAuth() @Get('api/v1/reviews/moderation')
  @Roles(UserRole.ADMIN)
  listModeration() {
    return this.reviewService.listForModeration();
  }

  @ApiBearerAuth() @Post('api/v1/reviews')
  create(@Body() dto: CreateReviewDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.reviewService.createReview(dto, actor);
  }

  @ApiBearerAuth() @Patch('api/v1/reviews/:id/reply')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyReviewDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.reviewService.replyToReview(id, dto.reply, actor);
  }

  @ApiBearerAuth() @Post('api/v1/reviews/:id/report')
  report(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviewService.reportReview(id);
  }

  @ApiBearerAuth() @Patch('api/v1/reviews/:id/moderate')
  @Roles(UserRole.ADMIN)
  moderate(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateReviewDto) {
    return this.reviewService.moderateReview(id, dto.status);
  }
}

export function createReviewAppModule(options?: { eventBus?: EventBusPort; useMemory?: boolean }) {
  const config = loadServiceConfig('review', 'REVIEW_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [ReviewController],
    providers: [
      ReviewService,
      {
        provide: REVIEW_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'review')),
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
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('review') },
    ],
  })
  class ReviewAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return ReviewAppModule;
}

@Module({ imports: [createReviewAppModule()] })
export class AppModule {}
