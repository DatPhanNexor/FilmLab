import {
  BadRequestException,
  Body,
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
import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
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

export class CreateArticleDto {
  @IsString() @MaxLength(220) title!: string;
  @IsIn(['TUTORIAL', 'REVIEW', 'QA', 'WORKSHOP', 'PHOTOWALK']) category!: string;
  @IsString() @MaxLength(15000) content!: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
}

export class ModerateArticleDto {
  @IsIn(['PUBLISHED', 'REJECTED']) status!: 'PUBLISHED' | 'REJECTED';
}

const COMMUNITY_PG_POOL = 'COMMUNITY_PG_POOL';

@Injectable()
export class CommunityService implements OnModuleDestroy {
  private readonly memArticles = new Map<string, {
    id: string; authorId: string; title: string; category: string; content: string;
    tags: string[]; status: 'PENDING_MODERATION' | 'PUBLISHED' | 'REJECTED'; kbApproved: boolean; createdAt: string;
  }>();
  private readonly memRegistrations = new Map<string, Set<string>>();

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    @Inject(COMMUNITY_PG_POOL) private readonly pool: Pool | null,
  ) {}

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  async createArticle(dto: CreateArticleDto, actor: AuthenticatedActor) {
    const autoPublish = actor.role === UserRole.EXPERT || actor.role === UserRole.ADMIN;
    const status = autoPublish ? 'PUBLISHED' : 'PENDING_MODERATION';
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO community.articles (author_id, title, category, content, tags, status, kb_approved)
         VALUES ($1,$2,$3,$4,$5,$6,FALSE) RETURNING *`,
        [actor.userId, dto.title, dto.category, dto.content, dto.tags ?? [], status],
      );
      const r = rows[0];
      return {
        id: r.id, authorId: r.author_id, title: r.title, category: r.category, content: r.content,
        tags: r.tags, status: r.status, kbApproved: r.kb_approved, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const article = {
      id: randomUUID(), authorId: actor.userId, title: dto.title, category: dto.category,
      content: dto.content, tags: dto.tags ?? [], status: status as 'PENDING_MODERATION' | 'PUBLISHED',
      kbApproved: false, createdAt: new Date().toISOString(),
    };
    this.memArticles.set(article.id, article);
    return article;
  }

  async listPublished(params?: { category?: string; search?: string }) {
    const cleanCategory =
      params?.category && ['TUTORIAL', 'REVIEW', 'QA', 'WORKSHOP', 'PHOTOWALK'].includes(params.category)
        ? params.category
        : null;
    const cleanSearch = params?.search?.trim().slice(0, 120) || null;
    if (this.pool) {
      const searchFilter = cleanSearch ? `%${cleanSearch}%` : null;
      const { rows } = await this.pool.query(
        `SELECT a.*, COALESCE(r.reg_count, 0)::int AS registration_count
         FROM community.articles a
         LEFT JOIN (
           SELECT article_id, COUNT(*)::int AS reg_count
           FROM community.event_registrations
           GROUP BY article_id
         ) r ON r.article_id = a.id
         WHERE a.status = 'PUBLISHED'
           AND ($1::text IS NULL OR a.category = $1)
           AND ($2::text IS NULL OR a.title ILIKE $2 OR a.content ILIKE $2)
         ORDER BY a.created_at DESC LIMIT 100`,
        [cleanCategory, searchFilter],
      );
      return rows.map((r) => ({
        id: r.id, authorId: r.author_id, title: r.title, category: r.category, content: r.content,
        tags: r.tags, status: r.status, kbApproved: r.kb_approved,
        registrationCount: Number(r.registration_count ?? 0),
        createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memArticles.values())
      .filter((a) => {
        if (a.status !== 'PUBLISHED') return false;
        if (cleanCategory && a.category !== cleanCategory) return false;
        if (cleanSearch && !`${a.title} ${a.content}`.toLowerCase().includes(cleanSearch.toLowerCase())) return false;
        return true;
      })
      .map((a) => ({ ...a, registrationCount: this.memRegistrations.get(a.id)?.size ?? 0 }));
  }

  async listMine(actor: AuthenticatedActor) {
    if (this.pool) {
      const isAdmin = actor.role === UserRole.ADMIN;
      const { rows } = isAdmin
        ? await this.pool.query('SELECT * FROM community.articles ORDER BY created_at DESC LIMIT 100')
        : await this.pool.query('SELECT * FROM community.articles WHERE author_id = $1 ORDER BY created_at DESC LIMIT 100', [actor.userId]);
      return rows.map((r) => ({
        id: r.id, authorId: r.author_id, title: r.title, category: r.category, content: r.content,
        tags: r.tags, status: r.status, kbApproved: r.kb_approved, createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memArticles.values()).filter(
      (a) => actor.role === UserRole.ADMIN || a.authorId === actor.userId,
    );
  }

  async moderateArticle(id: string, status: 'PUBLISHED' | 'REJECTED') {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE community.articles SET status = $1 WHERE id = $2 RETURNING *`,
        [status, id],
      );
      if (!rows[0]) throw new NotFoundException('Article not found');
      const r = rows[0];
      return {
        id: r.id, authorId: r.author_id, title: r.title, category: r.category, content: r.content,
        tags: r.tags, status: r.status, kbApproved: r.kb_approved, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const found = this.memArticles.get(id);
    if (!found) throw new NotFoundException('Article not found');
    found.status = status;
    return found;
  }

  async registerForEvent(articleId: string, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows: artRows } = await this.pool.query('SELECT * FROM community.articles WHERE id = $1', [articleId]);
      const art = artRows[0];
      if (!art || art.status !== 'PUBLISHED') throw new NotFoundException('Published community event not found');
      if (art.category !== 'WORKSHOP' && art.category !== 'PHOTOWALK') {
        throw new BadRequestException('Event registration is only available for WORKSHOP or PHOTOWALK posts');
      }
      await this.pool.query(
        `INSERT INTO community.event_registrations (article_id, user_id) VALUES ($1,$2) ON CONFLICT (article_id, user_id) DO NOTHING`,
        [articleId, actor.userId],
      );
      const { rows: cnt } = await this.pool.query(
        'SELECT COUNT(*)::int AS cnt FROM community.event_registrations WHERE article_id = $1',
        [articleId],
      );
      return { registered: true, articleId, registrationCount: cnt[0].cnt };
    }
    const art = this.memArticles.get(articleId);
    if (!art || art.status !== 'PUBLISHED') throw new NotFoundException('Published community event not found');
    if (art.category !== 'WORKSHOP' && art.category !== 'PHOTOWALK') {
      throw new BadRequestException('Event registration is only available for WORKSHOP or PHOTOWALK posts');
    }
    const set = this.memRegistrations.get(articleId) ?? new Set<string>();
    set.add(actor.userId);
    this.memRegistrations.set(articleId, set);
    return { registered: true, articleId, registrationCount: set.size };
  }

  async listMyEvents(actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT r.article_id, r.created_at AS registered_at, a.title, a.category
         FROM community.event_registrations r
         JOIN community.articles a ON a.id = r.article_id
         WHERE r.user_id = $1
         ORDER BY r.created_at DESC`,
        [actor.userId],
      );
      return rows.map((r) => ({
        articleId: r.article_id, title: r.title, category: r.category,
        registeredAt: new Date(r.registered_at).toISOString(),
      }));
    }
    const results: Array<{ articleId: string; title: string; category: string; registeredAt: string }> = [];
    for (const [articleId, users] of this.memRegistrations.entries()) {
      if (users.has(actor.userId)) {
        const art = this.memArticles.get(articleId);
        if (art) {
          results.push({ articleId, title: art.title, category: art.category, registeredAt: new Date().toISOString() });
        }
      }
    }
    return results;
  }

  async approveForKnowledgeBase(id: string) {
    let article: { id: string; title: string; category: string; content: string; tags: string[]; kbApproved: boolean; status: string };
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE community.articles SET status = 'PUBLISHED', kb_approved = TRUE WHERE id = $1 RETURNING *`,
        [id],
      );
      if (!rows[0]) throw new NotFoundException('Article not found');
      const r = rows[0];
      article = { id: r.id, title: r.title, category: r.category, content: r.content, tags: r.tags, kbApproved: r.kb_approved, status: r.status };
    } else {
      const found = this.memArticles.get(id);
      if (!found) throw new NotFoundException('Article not found');
      found.status = 'PUBLISHED';
      found.kbApproved = true;
      article = found;
    }

    await this.eventBus.publish(
      createDomainEvent({
        eventType: DOMAIN_EVENTS.COMMUNITY_KNOWLEDGE_PUBLISHED,
        producer: 'community-service',
        aggregateId: article.id,
        partitionKey: article.id,
        payload: {
          sourceId: article.id, title: article.title, category: article.category,
          content: article.content, tags: article.tags,
        },
      }),
    );
    return article;
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }

  async messagingHealth(): Promise<'up' | 'down' | 'memory'> {
    return this.eventBus.healthCheck();
  }
}

@ApiTags('Community & Knowledge')
@Controller()
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('community', {
      database: { status: await this.communityService.dbHealth() },
      messaging: { status: await this.communityService.messagingHealth() },
    });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('community', {
      database: { status: await this.communityService.dbHealth() },
      messaging: { status: await this.communityService.messagingHealth() },
    });
  }

  @Public() @Get('api/v1/community/articles')
  list(@Query('category') category?: string, @Query('search') search?: string) {
    return this.communityService.listPublished({ category, search });
  }

  @ApiBearerAuth() @Get('api/v1/community/articles/mine')
  listMine(@CurrentUser() actor: AuthenticatedActor) {
    return this.communityService.listMine(actor);
  }

  @ApiBearerAuth() @Post('api/v1/community/articles')
  create(@Body() dto: CreateArticleDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.communityService.createArticle(dto, actor);
  }

  @ApiBearerAuth() @Patch('api/v1/community/articles/:id/moderate')
  @Roles(UserRole.ADMIN)
  moderate(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateArticleDto) {
    return this.communityService.moderateArticle(id, dto.status);
  }

  @ApiBearerAuth() @Post('api/v1/community/articles/:id/register')
  register(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedActor) {
    return this.communityService.registerForEvent(id, actor);
  }

  @ApiBearerAuth() @Get('api/v1/community/events/my')
  myEvents(@CurrentUser() actor: AuthenticatedActor) {
    return this.communityService.listMyEvents(actor);
  }

  @ApiBearerAuth() @Patch('api/v1/community/articles/:id/approve-kb')
  @Roles(UserRole.ADMIN)
  approveKb(@Param('id', ParseUUIDPipe) id: string) {
    return this.communityService.approveForKnowledgeBase(id);
  }
}

export function createCommunityAppModule(options?: { eventBus?: EventBusPort; useMemory?: boolean }) {
  const config = loadServiceConfig('community', 'COMMUNITY_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [CommunityController],
    providers: [
      CommunityService,
      {
        provide: COMMUNITY_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'community')),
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
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('community') },
    ],
  })
  class CommunityAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return CommunityAppModule;
}

@Module({ imports: [createCommunityAppModule()] })
export class AppModule {}
