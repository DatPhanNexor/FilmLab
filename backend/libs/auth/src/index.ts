import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, SignJWT } from 'jose';
import { AuthenticatedActor, UserRole } from '@filmlab/contracts';
import { StructuredLogger } from '@filmlab/observability';

export const IS_PUBLIC_KEY = 'filmlab:is_public';
export const ROLES_KEY = 'filmlab:roles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedActor => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedActor }>();
    if (!request.user) {
      throw new UnauthorizedException('Authentication required');
    }
    return request.user;
  },
);

export interface AuthVerifierOptions {
  supabaseJwtSecret?: string;
  supabaseJwksUrl?: string;
  supabaseIssuer?: string;
  supabaseAudience?: string;
  internalServiceSecret: string;
  allowDevJwtFallback?: boolean;
}

const VALID_ROLES = new Set<string>(Object.values(UserRole));

function parseRole(raw: unknown): UserRole {
  if (typeof raw === 'string' && VALID_ROLES.has(raw)) {
    return raw as UserRole;
  }
  return UserRole.CUSTOMER;
}

export function signInternalActorHeaders(
  actor: AuthenticatedActor,
  secret: string,
): Record<string, string> {
  const payload = Buffer.from(JSON.stringify(actor), 'utf8').toString('base64url');
  const timestamp = Date.now().toString();
  const signature = createHmac('sha256', secret)
    .update(`${timestamp}.${payload}`)
    .digest('hex');

  return {
    'x-internal-actor': payload,
    'x-internal-ts': timestamp,
    'x-internal-sig': signature,
  };
}

export function verifyInternalActorHeaders(
  headers: Record<string, string | string[] | undefined>,
  secret: string,
  maxAgeMs = 60_000,
): AuthenticatedActor | null {
  const payload = headers['x-internal-actor'];
  const ts = headers['x-internal-ts'];
  const sig = headers['x-internal-sig'];

  if (typeof payload !== 'string' || typeof ts !== 'string' || typeof sig !== 'string') {
    return null;
  }
  const parsedTs = Number(ts);
  if (!Number.isFinite(parsedTs) || Math.abs(Date.now() - parsedTs) > maxAgeMs) {
    return null;
  }
  const expected = createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthenticatedActor;
    if (!decoded.userId || !decoded.email) return null;
    return {
      ...decoded,
      role: parseRole(decoded.role),
    };
  } catch {
    return null;
  }
}

export function signInternalServiceToken(serviceName: string, secret: string): string {
  const ts = Date.now().toString();
  const sig = createHmac('sha256', secret).update(`${serviceName}:${ts}`).digest('hex');
  return `${serviceName}.${ts}.${sig}`;
}

export function verifyInternalServiceToken(
  token: string | undefined,
  secret: string,
  maxAgeMs = 60_000,
): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [serviceName, ts, sig] = parts;
  const parsedTs = Number(ts);
  if (!Number.isFinite(parsedTs) || Math.abs(Date.now() - parsedTs) > maxAgeMs) {
    return null;
  }
  const expected = createHmac('sha256', secret).update(`${serviceName}:${ts}`).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  return serviceName;
}

export async function signTestJwt(
  actor: AuthenticatedActor,
  secret: string,
  expiresIn = '1h',
): Promise<string> {
  const key = new TextEncoder().encode(secret);
  return new SignJWT({
    email: actor.email,
    role: actor.role,
    full_name: actor.fullName,
    app_metadata: { role: actor.role, lab_ids: actor.labIds ?? [] },
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(actor.userId)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

@Injectable()
export class JwtTokenVerifier {
  private jwks?: ReturnType<typeof createRemoteJWKSet>;
  private readonly logger = new StructuredLogger('auth-verifier');

  constructor(private readonly options: AuthVerifierOptions) {
    if (options.supabaseJwksUrl && options.supabaseJwksUrl.startsWith('https://') && !options.supabaseJwksUrl.includes('YOUR_PROJECT_REF')) {
      this.jwks = createRemoteJWKSet(new URL(options.supabaseJwksUrl));
    }
  }

  private get normalizedIssuer(): string | undefined {
    return this.options.supabaseIssuer ? this.options.supabaseIssuer.replace(/\/+$/, '') : undefined;
  }

  async verifyBearerToken(token: string): Promise<AuthenticatedActor> {
    if (!token || token.length > 8192 || token.split('.').length !== 3) {
      throw new UnauthorizedException('Malformed Bearer token');
    }
    try {
      const header = decodeProtectedHeader(token);
      const alg = header.alg;
      let payload: Record<string, unknown>;

      if (alg === 'ES256' || alg === 'RS256') {
        if (!this.jwks) {
          throw new UnauthorizedException('JWKS verification is not configured for asymmetric JWT');
        }
        const verified = await jwtVerify(token, this.jwks, {
          algorithms: ['ES256', 'RS256'],
          ...(this.normalizedIssuer ? { issuer: this.normalizedIssuer } : {}),
          ...(this.options.supabaseAudience ? { audience: this.options.supabaseAudience } : {}),
        });
        payload = verified.payload as Record<string, unknown>;
      } else if (alg === 'HS256') {
        if (this.options.supabaseJwtSecret && !this.options.supabaseJwtSecret.startsWith('CHANGE_ME')) {
          const key = new TextEncoder().encode(this.options.supabaseJwtSecret);
          const verified = await jwtVerify(token, key, {
            algorithms: ['HS256'],
            ...(this.normalizedIssuer ? { issuer: this.normalizedIssuer } : {}),
            ...(this.options.supabaseAudience ? { audience: this.options.supabaseAudience } : {}),
          });
          payload = verified.payload as Record<string, unknown>;
        } else if (this.options.allowDevJwtFallback && process.env.NODE_ENV !== 'production') {
          const key = new TextEncoder().encode(this.options.internalServiceSecret);
          const verified = await jwtVerify(token, key, { algorithms: ['HS256'] });
          payload = verified.payload as Record<string, unknown>;
        } else {
          throw new UnauthorizedException('HS256 JWT verification is disabled or not configured');
        }
      } else {
        throw new UnauthorizedException(`Unsupported JWT algorithm: ${String(alg ?? 'none')}`);
      }

      const sub = payload.sub;
      const email = payload.email;
      if (typeof sub !== 'string' || !sub.trim() || typeof email !== 'string' || !email.trim()) {
        throw new UnauthorizedException('Malformed JWT claims');
      }

      const appMeta = (payload.app_metadata as Record<string, unknown> | undefined) ?? {};
      const userMeta = (payload.user_metadata as Record<string, unknown> | undefined) ?? {};
      const resolvedRole = parseRole(appMeta.role ?? payload.role);
      const labIds = Array.isArray(appMeta.lab_ids)
        ? appMeta.lab_ids.filter((id): id is string => typeof id === 'string')
        : [];
      const rawFullName = typeof payload.full_name === 'string'
        ? payload.full_name
        : typeof userMeta.full_name === 'string'
          ? userMeta.full_name
          : undefined;

      return {
        userId: sub,
        email,
        role: resolvedRole,
        fullName: rawFullName,
        labIds,
      };
    } catch (err) {
      this.logger.warn('Bearer JWT verification rejected', {
        reason: err instanceof Error ? err.message : 'verification_failed',
      });
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}

export const AUTH_VERIFIER_OPTIONS = 'FILMLAB_AUTH_VERIFIER_OPTIONS';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly verifier: JwtTokenVerifier;

  constructor(
    private readonly reflector: Reflector,
    private readonly options: AuthVerifierOptions,
  ) {
    this.verifier = new JwtTokenVerifier(options);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      user?: AuthenticatedActor;
    }>();

    const internalActor = verifyInternalActorHeaders(
      request.headers,
      this.options.internalServiceSecret,
    );
    if (internalActor) {
      request.user = internalActor;
      return true;
    }

    const authHeader = request.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        request.user = await this.verifier.verifyBearerToken(token);
        return true;
      }
    }

    if (isPublic) {
      return true;
    }

    throw new UnauthorizedException('Missing or invalid Bearer token');
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedActor }>();
    if (!request.user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (!requiredRoles.includes(request.user.role)) {
      throw new ForbiddenException(
        `Role ${request.user.role} is not permitted for this operation`,
      );
    }
    return true;
  }
}
