import {
  Controller,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AuthenticatedActor, DOMAIN_EVENTS } from '@filmlab/contracts';
import { CurrentUser, JwtAuthGuard, Public, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware, createBoundedPgPool } from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import {
  createServiceEventBus,
  EVENT_BUS_TOKEN,
  EventBusPort,
  InMemoryEventBus,
} from '@filmlab/messaging';
import { buildHealthPayload } from '@filmlab/observability';

export interface NotificationItem {
  id: string;
  userId: string;
  eventType: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

const NOTIFICATION_PG_POOL = 'NOTIFICATION_PG_POOL';

@Injectable()
export class NotificationService implements OnModuleInit, OnModuleDestroy {
  private readonly memItems = new Map<string, NotificationItem>();
  private readonly memProcessed = new Set<string>();

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    @Inject(NOTIFICATION_PG_POOL) private readonly pool: Pool | null,
  ) {}

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  async onModuleInit() {
    try {
      await this.eventBus.subscribe<{ customerId?: string; orderCode?: string }>(
        'notification.order-confirmed',
        DOMAIN_EVENTS.ORDER_CONFIRMED,
        async (evt) => {
          if (evt.payload.customerId) {
            await this.recordIdempotent(
              evt.eventId,
              evt.eventType,
              evt.payload.customerId,
              'Order Confirmed',
              `Your film processing order ${evt.payload.orderCode ?? evt.aggregateId} has been confirmed.`,
            );
          }
        },
      );
      await this.eventBus.subscribe<{ customerId?: string; orderId?: string }>(
        'notification.workflow-completed',
        DOMAIN_EVENTS.WORKFLOW_COMPLETED,
        async (evt) => {
          if (evt.payload.customerId) {
            await this.recordIdempotent(
              evt.eventId,
              evt.eventType,
              evt.payload.customerId,
              'Film Processing Completed',
              `All film rolls for order ${evt.payload.orderId} have completed darkroom QC.`,
            );
          }
        },
      );
      await this.eventBus.subscribe<{ customerId?: string; orderId?: string; toStage?: string }>(
        'notification.workflow-stage',
        DOMAIN_EVENTS.WORKFLOW_STAGE_CHANGED,
        async (evt) => {
          if (evt.payload.customerId && evt.payload.toStage) {
            await this.recordIdempotent(
              evt.eventId,
              evt.eventType,
              evt.payload.customerId,
              'Film Processing Update',
              `Your film roll processing stage advanced to ${evt.payload.toStage}.`,
            );
          }
        },
      );
      await this.eventBus.subscribe<{ customerId?: string; orderId?: string }>(
        'notification.media-uploaded',
        DOMAIN_EVENTS.MEDIA_UPLOADED,
        async (evt) => {
          if (evt.payload.customerId) {
            await this.recordIdempotent(
              evt.eventId,
              evt.eventType,
              evt.payload.customerId,
              'Digital Film Scans Ready',
              `Your film scans for order ${evt.payload.orderId ?? evt.aggregateId} are now ready in your Digital Archive.`,
            );
          }
        },
      );
      await this.eventBus.subscribe<{ customerId?: string; orderId?: string; status?: string }>(
        'notification.logistics-status',
        DOMAIN_EVENTS.LOGISTICS_STATUS_CHANGED,
        async (evt) => {
          if (evt.payload.customerId && evt.payload.status) {
            await this.recordIdempotent(
              evt.eventId,
              evt.eventType,
              evt.payload.customerId,
              'Film Delivery Update',
              `Shipment status for order ${evt.payload.orderId ?? evt.aggregateId} changed to ${evt.payload.status}.`,
            );
          }
        },
      );
    } catch {
      // Deferred when Apache Kafka broker is offline
    }
  }

  async recordIdempotent(eventId: string, eventType: string, userId: string, title: string, body: string) {
    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const seen = await client.query('SELECT event_id FROM notifications.processed_events WHERE event_id = $1', [eventId]);
        if (seen.rows.length > 0) {
          await client.query('ROLLBACK');
          return null;
        }
        const { rows } = await client.query(
          `INSERT INTO notifications.notifications (user_id, event_type, title, body) VALUES ($1,$2,$3,$4) RETURNING *`,
          [userId, eventType, title, body],
        );
        await client.query(
          `INSERT INTO notifications.processed_events (event_id, event_type) VALUES ($1,$2)`,
          [eventId, eventType],
        );
        await client.query('COMMIT');
        return rows[0];
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
    if (this.memProcessed.has(eventId)) return null;
    this.memProcessed.add(eventId);
    const item: NotificationItem = {
      id: randomUUID(), userId, eventType, title, body, isRead: false, createdAt: new Date().toISOString(),
    };
    this.memItems.set(item.id, item);
    return item;
  }

  async listMine(actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM notifications.notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [actor.userId],
      );
      return rows.map((r) => ({
        id: r.id, userId: r.user_id, eventType: r.event_type, title: r.title, body: r.body,
        isRead: r.is_read, createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memItems.values()).filter((n) => n.userId === actor.userId);
  }

  async getUnreadCount(actor: AuthenticatedActor): Promise<{ unreadCount: number }> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT COUNT(*)::int AS cnt FROM notifications.notifications WHERE user_id = $1 AND is_read = FALSE`,
        [actor.userId],
      );
      return { unreadCount: Number(rows[0]?.cnt ?? 0) };
    }
    let unreadCount = 0;
    for (const item of this.memItems.values()) {
      if (item.userId === actor.userId && !item.isRead) {
        unreadCount += 1;
      }
    }
    return { unreadCount };
  }

  async markRead(id: string, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE notifications.notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING *`,
        [id, actor.userId],
      );
      if (!rows[0]) throw new NotFoundException('Notification not found');
      const r = rows[0];
      return {
        id: r.id, userId: r.user_id, eventType: r.event_type, title: r.title, body: r.body,
        isRead: r.is_read, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const item = this.memItems.get(id);
    if (!item || item.userId !== actor.userId) throw new NotFoundException('Notification not found');
    item.isRead = true;
    return item;
  }

  async markAllRead(actor: AuthenticatedActor) {
    if (this.pool) {
      const result = await this.pool.query(
        `UPDATE notifications.notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
        [actor.userId],
      );
      return { updated: result.rowCount ?? 0 };
    }
    let updated = 0;
    for (const item of this.memItems.values()) {
      if (item.userId === actor.userId && !item.isRead) {
        item.isRead = true;
        updated += 1;
      }
    }
    return { updated };
  }

  async healthChecks() {
    let db: 'up' | 'down' | 'memory' = 'memory';
    if (this.pool) {
      try { await this.pool.query('SELECT 1'); db = 'up'; } catch { db = 'down'; }
    }
    const mq = await this.eventBus.healthCheck();
    return { database: { status: db }, messaging: { status: mq } };
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller()
export class NotificationController {
  constructor(private readonly service: NotificationService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('notification', await this.service.healthChecks());
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('notification', await this.service.healthChecks());
  }

  @Get('api/v1/notifications')
  list(@CurrentUser() actor: AuthenticatedActor) {
    return this.service.listMine(actor);
  }

  @Get('api/v1/notifications/unread-count')
  unreadCount(@CurrentUser() actor: AuthenticatedActor) {
    return this.service.getUnreadCount(actor);
  }

  @Patch('api/v1/notifications/read-all')
  markAllRead(@CurrentUser() actor: AuthenticatedActor) {
    return this.service.markAllRead(actor);
  }

  @Patch('api/v1/notifications/:id/read')
  markRead(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedActor) {
    return this.service.markRead(id, actor);
  }
}

export function createNotificationAppModule(options?: { eventBus?: EventBusPort; useMemory?: boolean }) {
  const config = loadServiceConfig('notification', 'NOTIFICATION_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [NotificationController],
    providers: [
      NotificationService,
      {
        provide: NOTIFICATION_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'notification')),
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
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('notification') },
    ],
  })
  class NotificationAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return NotificationAppModule;
}

@Module({ imports: [createNotificationAppModule()] })
export class AppModule {}
