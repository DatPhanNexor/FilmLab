import {
  All,
  BadGatewayException,
  BadRequestException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthenticatedActor, UserRole } from '@filmlab/contracts';
import type { BaseServiceConfig } from '@filmlab/configuration';
import { JwtTokenVerifier, Public, signInternalActorHeaders } from '@filmlab/auth';
import type { TracedRequest } from '@filmlab/common';
import { buildHealthPayload, StructuredLogger } from '@filmlab/observability';

export const GATEWAY_CONFIG = 'FILMLAB_GATEWAY_CONFIG';

interface RouteRule {
  prefix: string;
  targetUrl: string;
  serviceName: string;
  publicMethods?: string[];
}

@ApiTags('Gateway')
@Controller()
export class GatewayController {
  private readonly verifier: JwtTokenVerifier;
  private readonly routes: RouteRule[];
  private readonly roleCache = new Map<string, { role: UserRole; expiresAt: number }>();

  constructor(@Inject(GATEWAY_CONFIG) private readonly config: BaseServiceConfig) {
    this.verifier = new JwtTokenVerifier({
      supabaseJwtSecret: config.SUPABASE_JWT_SECRET,
      supabaseJwksUrl: config.SUPABASE_JWKS_URL,
      supabaseIssuer: config.SUPABASE_URL ? `${config.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1` : undefined,
      supabaseAudience: config.SUPABASE_AUDIENCE,
      internalServiceSecret: config.INTERNAL_SERVICE_SECRET,
      allowDevJwtFallback: config.ALLOW_DEV_JWT_FALLBACK,
    });

    this.routes = [
      { prefix: '/api/v1/auth', targetUrl: config.PROFILE_SERVICE_URL, serviceName: 'profile', publicMethods: ['POST'] },
      { prefix: '/api/v1/profiles', targetUrl: config.PROFILE_SERVICE_URL, serviceName: 'profile' },
      { prefix: '/api/v1/admin/users', targetUrl: config.PROFILE_SERVICE_URL, serviceName: 'profile' },
      {
        prefix: '/api/v1/labs',
        targetUrl: config.LAB_SERVICE_URL,
        serviceName: 'lab',
        publicMethods: ['GET'],
      },
      { prefix: '/api/v1/admin/labs', targetUrl: config.LAB_SERVICE_URL, serviceName: 'lab' },
      { prefix: '/api/v1/orders', targetUrl: config.ORDER_SERVICE_URL, serviceName: 'order' },
      { prefix: '/api/v1/lab/orders', targetUrl: config.ORDER_SERVICE_URL, serviceName: 'order' },
      { prefix: '/api/v1/workflows', targetUrl: config.WORKFLOW_SERVICE_URL, serviceName: 'workflow' },
      // Phase 2 route bindings (activated as services 05–13 deploy)
      { prefix: '/api/v1/media', targetUrl: config.MEDIA_SERVICE_URL, serviceName: 'media' },
      { prefix: '/api/v1/payments/webhooks', targetUrl: config.PAYMENT_SERVICE_URL, serviceName: 'payment', publicMethods: ['POST'] },
      { prefix: '/api/v1/payments/vnpay/ipn', targetUrl: config.PAYMENT_SERVICE_URL, serviceName: 'payment', publicMethods: ['GET'] },
      { prefix: '/api/v1/payments/vnpay/return', targetUrl: config.PAYMENT_SERVICE_URL, serviceName: 'payment', publicMethods: ['GET'] },
      { prefix: '/api/v1/payments', targetUrl: config.PAYMENT_SERVICE_URL, serviceName: 'payment' },
      { prefix: '/api/v1/logistics', targetUrl: config.LOGISTICS_SERVICE_URL, serviceName: 'logistics' },
      { prefix: '/api/v1/marketplace/transactions', targetUrl: config.MARKETPLACE_SERVICE_URL, serviceName: 'marketplace' },
      { prefix: '/api/v1/marketplace/listings/moderation', targetUrl: config.MARKETPLACE_SERVICE_URL, serviceName: 'marketplace' },
      { prefix: '/api/v1/marketplace', targetUrl: config.MARKETPLACE_SERVICE_URL, serviceName: 'marketplace', publicMethods: ['GET'] },
      { prefix: '/api/v1/community/articles/mine', targetUrl: config.COMMUNITY_SERVICE_URL, serviceName: 'community' },
      { prefix: '/api/v1/community/events', targetUrl: config.COMMUNITY_SERVICE_URL, serviceName: 'community' },
      { prefix: '/api/v1/community', targetUrl: config.COMMUNITY_SERVICE_URL, serviceName: 'community', publicMethods: ['GET'] },
      { prefix: '/api/v1/reviews/moderation', targetUrl: config.REVIEW_SERVICE_URL, serviceName: 'review' },
      { prefix: '/api/v1/reviews', targetUrl: config.REVIEW_SERVICE_URL, serviceName: 'review', publicMethods: ['GET'] },
      { prefix: '/api/v1/ai/knowledge-graph', targetUrl: config.AI_SERVICE_URL, serviceName: 'ai', publicMethods: ['GET'] },
      { prefix: '/api/v1/ai/recommendations/labs', targetUrl: config.AI_SERVICE_URL, serviceName: 'ai', publicMethods: ['POST'] },
      { prefix: '/api/v1/ai', targetUrl: config.AI_SERVICE_URL, serviceName: 'ai' },
      { prefix: '/api/v1/notifications', targetUrl: config.NOTIFICATION_SERVICE_URL, serviceName: 'notification' },
      { prefix: '/api/v1/platform', targetUrl: config.PLATFORM_OPS_SERVICE_URL, serviceName: 'platform-operations' },
    ];
  }

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'API Gateway aggregated health check across core services' })
  async health() {
    const targets: Array<[string, string]> = [
      ['profile', this.config.PROFILE_SERVICE_URL],
      ['lab', this.config.LAB_SERVICE_URL],
      ['order', this.config.ORDER_SERVICE_URL],
      ['workflow', this.config.WORKFLOW_SERVICE_URL],
    ];

    const checks: Record<string, { status: 'up' | 'down' | 'memory'; detail?: string }> = {
      gateway: { status: 'up' },
    };

    await Promise.all(
      targets.map(async ([name, url]) => {
        try {
          const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
          checks[name] = { status: r.ok ? 'up' : 'down', detail: `HTTP ${r.status}` };
        } catch {
          checks[name] = { status: 'down', detail: 'unreachable' };
        }
      }),
    );

    return buildHealthPayload('api-gateway', checks);
  }

  @Public()
  @Get('health/full')
  @ApiOperation({ summary: 'API Gateway aggregated health check across all 13 business microservices' })
  async healthFull() {
    const targets: Array<[string, string]> = [
      ['profile', this.config.PROFILE_SERVICE_URL],
      ['lab', this.config.LAB_SERVICE_URL],
      ['order', this.config.ORDER_SERVICE_URL],
      ['workflow', this.config.WORKFLOW_SERVICE_URL],
      ['media', this.config.MEDIA_SERVICE_URL],
      ['payment', this.config.PAYMENT_SERVICE_URL],
      ['logistics', this.config.LOGISTICS_SERVICE_URL],
      ['marketplace', this.config.MARKETPLACE_SERVICE_URL],
      ['community', this.config.COMMUNITY_SERVICE_URL],
      ['review', this.config.REVIEW_SERVICE_URL],
      ['ai', this.config.AI_SERVICE_URL],
      ['notification', this.config.NOTIFICATION_SERVICE_URL],
      ['platform-operations', this.config.PLATFORM_OPS_SERVICE_URL],
    ];

    const checks: Record<string, { status: 'up' | 'down' | 'memory'; detail?: string }> = {
      gateway: { status: 'up' },
    };

    await Promise.all(
      targets.map(async ([name, url]) => {
        try {
          const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
          checks[name] = { status: r.ok ? 'up' : 'down', detail: `HTTP ${r.status}` };
        } catch {
          checks[name] = { status: 'down', detail: 'unreachable' };
        }
      }),
    );

    return buildHealthPayload('api-gateway', checks);
  }

  @Public()
  @Get('ready')
  async ready() {
    return buildHealthPayload('api-gateway', { gateway: { status: 'up' } });
  }

  @Public()
  @All('api/v1/*path')
  async proxyRequest(@Req() req: TracedRequest, @Res() res: Response) {
    const logger = new StructuredLogger('api-gateway');
    const pathOnly = req.originalUrl.split('?')[0];
    const hasCtl = req.originalUrl.includes('\r') || req.originalUrl.includes('\n') || req.originalUrl.includes('\0');
    if (
      !pathOnly.startsWith('/api/v1/') ||
      pathOnly.includes('..') ||
      pathOnly.includes('\\') ||
      /%2e/i.test(pathOnly) ||
      hasCtl
    ) {
      throw new BadRequestException('Invalid API request path');
    }
    const matched = this.routes.find((r) => pathOnly === r.prefix || pathOnly.startsWith(`${r.prefix}/`));
    if (!matched) {
      throw new NotFoundException(`No microservice route configured for ${pathOnly}`);
    }

    const isRestrictedSubpath = /^\/api\/v1\/labs\/[^/]+\/staff(\/|$)/.test(pathOnly);
    const isPublicRoute =
      !isRestrictedSubpath && (matched.publicMethods?.includes(req.method.toUpperCase()) ?? false);
    const authHeader = req.headers.authorization;
    const forwardHeaders: Record<string, string> = {
      'x-request-id': req.requestId || '',
      'x-correlation-id': req.correlationId || '',
    };

    if (typeof req.headers['idempotency-key'] === 'string') {
      forwardHeaders['idempotency-key'] = req.headers['idempotency-key'];
    }
    if (typeof req.headers['x-filmlab-signature'] === 'string') {
      forwardHeaders['x-filmlab-signature'] = req.headers['x-filmlab-signature'];
    }
    if (typeof req.headers['x-filmlab-timestamp'] === 'string') {
      forwardHeaders['x-filmlab-timestamp'] = req.headers['x-filmlab-timestamp'];
    }
    if (typeof req.headers['x-filmlab-event-id'] === 'string') {
      forwardHeaders['x-filmlab-event-id'] = req.headers['x-filmlab-event-id'];
    }
    if (typeof req.headers['content-type'] === 'string') {
      forwardHeaders['content-type'] = req.headers['content-type'];
    }

    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      let actor = await this.verifier.verifyBearerToken(token);
      if (actor.role === UserRole.CUSTOMER && pathOnly !== '/api/v1/profiles/me') {
        actor = await this.enrichRoleFromProfileService(actor);
      }
      Object.assign(
        forwardHeaders,
        signInternalActorHeaders(actor, this.config.INTERNAL_SERVICE_SECRET),
      );
      forwardHeaders.authorization = authHeader;
    } else if (!isPublicRoute) {
      throw new UnauthorizedException('Missing or invalid Bearer token');
    }

    const upstreamUrl = `${matched.targetUrl}${req.originalUrl}`;
    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
    const bodyPayload = hasBody
      ? req.rawBody && req.rawBody.length > 0
        ? new Uint8Array(req.rawBody)
        : req.body !== undefined
          ? JSON.stringify(req.body)
          : undefined
      : undefined;

    try {
      const upstreamRes = await fetch(upstreamUrl, {
        method: req.method,
        headers: forwardHeaders,
        body: bodyPayload,
        signal: AbortSignal.timeout(10_000),
      });

      if (upstreamRes.ok) {
        this.invalidateRoleCacheOnMutation(pathOnly, req.method.toUpperCase());
      }

      const contentType = upstreamRes.headers.get('content-type') || 'application/json';
      const rawBody = await upstreamRes.text();
      res.status(upstreamRes.status).type(contentType).send(rawBody);
    } catch (err) {
      logger.error('Downstream proxy error', {
        service: matched.serviceName,
        error: err instanceof Error ? err.message : 'timeout',
      });
      throw new BadGatewayException(`Downstream ${matched.serviceName} service temporarily unavailable`);
    }
  }

  private invalidateRoleCacheOnMutation(pathOnly: string, method: string): void {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return;
    const roleMatch = /^\/api\/v1\/admin\/users\/([^/]+)\/role$/.exec(pathOnly);
    if (roleMatch?.[1]) {
      this.roleCache.delete(decodeURIComponent(roleMatch[1]));
      return;
    }
    if (
      /^\/api\/v1\/admin\/labs\/[^/]+\/approve$/.test(pathOnly) ||
      /^\/api\/v1\/labs\/[^/]+\/staff(\/|$)/.test(pathOnly)
    ) {
      this.roleCache.clear();
    }
  }

  private async enrichRoleFromProfileService(actor: AuthenticatedActor): Promise<AuthenticatedActor> {
    const cached = this.roleCache.get(actor.userId);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      return { ...actor, role: cached.role };
    }
    try {
      const res = await fetch(`${this.config.PROFILE_SERVICE_URL}/api/v1/profiles/me`, {
        method: 'GET',
        headers: signInternalActorHeaders(actor, this.config.INTERNAL_SERVICE_SECRET),
        signal: AbortSignal.timeout(1200),
      });
      if (!res.ok) return actor;
      const body = (await res.json()) as { role?: unknown };
      const allowed = new Set<string>(Object.values(UserRole));
      const authoritativeRole =
        typeof body.role === 'string' && allowed.has(body.role) ? (body.role as UserRole) : actor.role;
      if (this.roleCache.size >= 500) {
        const oldestKey = this.roleCache.keys().next().value;
        if (oldestKey) this.roleCache.delete(oldestKey);
      }
      this.roleCache.set(actor.userId, { role: authoritativeRole, expiresAt: now + 30_000 });
      return { ...actor, role: authoritativeRole };
    } catch {
      return actor;
    }
  }
}
