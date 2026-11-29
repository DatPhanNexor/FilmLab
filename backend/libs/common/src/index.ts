import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  INestApplication,
  Injectable,
  NestMiddleware,
  ValidationPipe,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import tls from 'node:tls';
import { PrismaPg } from '@prisma/adapter-pg';
import express from 'express';
import helmet from 'helmet';
import { Pool } from 'pg';
import type { NextFunction, Request, Response } from 'express';
import type { PaginatedResponse, ProblemDetails } from '@filmlab/contracts';
import { getPgPoolMax } from '@filmlab/configuration';
import { runWithTraceContext, StructuredLogger } from '@filmlab/observability';

export interface TracedRequest extends Request {
  requestId?: string;
  correlationId?: string;
  rawBody?: Buffer;
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: TracedRequest, res: Response, next: NextFunction) {
    const requestId = (req.headers['x-request-id'] as string | undefined) || randomUUID();
    const correlationId = (req.headers['x-correlation-id'] as string | undefined) || requestId;

    req.requestId = requestId;
    req.correlationId = correlationId;
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-correlation-id', correlationId);

    runWithTraceContext({ requestId, correlationId }, () => next());
  }
}

@Catch()
export class ProblemDetailsExceptionFilter implements ExceptionFilter {
  private readonly logger: StructuredLogger;

  constructor(serviceName: string) {
    this.logger = new StructuredLogger(serviceName);
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<TracedRequest>();
    const res = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = 'Internal Server Error';
    let detail = 'An unexpected error occurred.';
    let errorCode = 'INTERNAL_SERVER_ERROR';
    let errors: Array<{ field?: string; message: string }> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      title = HttpStatus[status] ?? 'HTTP Error';

      if (typeof response === 'string') {
        detail = response;
      } else if (response && typeof response === 'object') {
        const body = response as Record<string, unknown>;
        if (Array.isArray(body.message)) {
          detail = 'Request validation failed.';
          errorCode = 'VALIDATION_ERROR';
          errors = body.message.map((m) => ({ message: String(m) }));
        } else if (typeof body.message === 'string') {
          detail = body.message;
        }
        if (typeof body.errorCode === 'string') {
          errorCode = body.errorCode;
        } else if (errorCode === 'INTERNAL_SERVER_ERROR') {
          errorCode = `HTTP_${status}`;
        }
      }
    } else {
      this.logger.error('Unhandled exception', {
        path: req?.url,
        method: req?.method,
        errorMessage: exception instanceof Error ? exception.message : String(exception),
      });
    }

    const problem: ProblemDetails = {
      type: `https://filmlab.dev/errors/${errorCode.toLowerCase()}`,
      title,
      status,
      detail,
      instance: req?.originalUrl || req?.url || '/',
      errorCode,
      requestId: req?.requestId || 'unknown',
      timestamp: new Date().toISOString(),
      ...(errors ? { errors } : {}),
    };

    res.status(status).type('application/problem+json').json(problem);
  }
}

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export function buildPaginatedResponse<T>(
  items: T[],
  total: number,
  page = 1,
  limit = 20,
): PaginatedResponse<T> {
  return {
    data: items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export function createCommonValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
  });
}

/** Creates a Pool bounded by PG_POOL_MAX to prevent Postgres connection exhaustion across 13 services. */
export function createBoundedPgPool(connectionString: string): Pool {
  let effectiveConn = connectionString;
  let caPath = (process.env.PG_SSL_CA_PATH || '').trim();
  let parsedHostname = '';

  try {
    const parsedUrl = new URL(connectionString);
    parsedHostname = parsedUrl.hostname;
    const urlCaParam = (parsedUrl.searchParams.get('sslrootcert') || '').trim();
    if (!caPath && urlCaParam) {
      caPath = urlCaParam;
    }
    if (caPath) {
      // Remove URL sslmode parameters so pg-connection-string never overrides explicit strict CA TLS options.
      parsedUrl.searchParams.delete('sslmode');
      parsedUrl.searchParams.delete('sslrootcert');
      parsedUrl.searchParams.delete('uselibpqcompat');
      effectiveConn = parsedUrl.toString();
    }
  } catch {
    // Preserve raw connection string if non-URL libpq syntax is provided
  }

  let ssl:
    | {
        ca: string;
        rejectUnauthorized: true;
        servername?: string;
        checkServerIdentity?: (hostname: string, cert: tls.PeerCertificate) => Error | undefined;
      }
    | undefined;

  if (caPath) {
    if (!fs.existsSync(caPath)) {
      throw new Error(`Configured PostgreSQL SSL CA file does not exist: ${caPath}`);
    }
    const caPem = fs.readFileSync(caPath, 'utf8');
    ssl = {
      ca: caPem,
      rejectUnauthorized: true,
      ...(parsedHostname
        ? {
            servername: parsedHostname,
            checkServerIdentity: (_host: string, cert: tls.PeerCertificate) =>
              tls.checkServerIdentity(parsedHostname, cert),
          }
        : {}),
    };
  }

  return new Pool({
    connectionString: effectiveConn,
    max: getPgPoolMax(),
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 5_000,
    ...(ssl ? { ssl } : {}),
  });
}

interface GeneratedPrismaModule<TClient> {
  PrismaClient: new (options: { adapter: PrismaPg }) => TClient;
}

/**
 * Loads the schema-specific generated Prisma 7 client anchored to backend CWD
 * (safe for both TS/Jest and compiled NestJS monorepo dist/ entrypoints).
 */
export function loadPrismaServiceClient<TClient>(
  schemaDir: string,
  databaseUrl: string,
): { pool: Pool; prisma: TClient } {
  const pool = createBoundedPgPool(databaseUrl);
  const adapter = new PrismaPg(pool);
  const nodeRequire = createRequire(path.join(process.cwd(), 'package.json'));
  const clientPath = path.resolve(process.cwd(), 'prisma', schemaDir, 'generated', 'client');
  const mod = nodeRequire(clientPath) as GeneratedPrismaModule<TClient>;
  return { pool, prisma: new mod.PrismaClient({ adapter }) };
}

const SAFE_EXTENSION_BY_MIME: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/tiff': ['.tif', '.tiff'],
};

/** Validates and normalizes an uploaded file name against path traversal and MIME extension mismatches. */
export function sanitizeSafeFileName(rawFileName: string, mimeType: string): string {
  const hasControlChar = Array.from(rawFileName ?? '').some((ch) => {
    const code = ch.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });
  if (!rawFileName || hasControlChar || rawFileName.includes('\\') || rawFileName.includes('/') || rawFileName.includes('..')) {
    throw new BadRequestException('Invalid fileName: path separators and traversal sequences are prohibited');
  }
  const base = path.posix.basename(rawFileName.trim());
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(base)) {
    throw new BadRequestException('Invalid fileName: only alphanumeric, dot, underscore, and hyphen characters are allowed');
  }
  const ext = path.posix.extname(base).toLowerCase();
  const allowedExts = SAFE_EXTENSION_BY_MIME[mimeType];
  if (!allowedExts || !allowedExts.includes(ext)) {
    throw new BadRequestException(`File extension "${ext || 'none'}" does not match declared mimeType "${mimeType}"`);
  }
  return base;
}

/** Verifies magic-byte file signatures from base64 or hex header bytes against allowed raster scan MIME types. */
export function verifyImageMagicBytes(headerSample: string, mimeType: string): boolean {
  const cleaned = headerSample.trim();
  const buf = /^[0-9a-fA-F]+$/.test(cleaned) && cleaned.length % 2 === 0
    ? Buffer.from(cleaned, 'hex')
    : Buffer.from(cleaned, 'base64');

  if (buf.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    // WebP container: bytes 0..3 = "RIFF", bytes 8..11 = "WEBP"
    return (
      buf.length >= 12 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  if (mimeType === 'image/tiff') {
    const isLeTiff = buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00;
    const isBeTiff = buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a;
    return isLeTiff || isBeTiff;
  }
  return false;
}

/** Applies standard security headers, body limits, proxy trust, CORS, validation pipe, and shutdown hooks. */
export function configureStandardHttpApp(
  app: INestApplication,
  corsOrigins: string[],
  useValidationPipe = true,
  options?: { allowSwaggerDocs?: boolean; trustProxyHops?: number; bodyLimit?: string },
): void {
  const expressApp = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
    set?: (setting: string, val: unknown) => void;
  };
  expressApp.disable?.('x-powered-by');
  const hops = options?.trustProxyHops ?? (Number(process.env.TRUST_PROXY_HOPS) || 0);
  expressApp.set?.('trust proxy', hops > 0 ? hops : false);

  const allowDocs = options?.allowSwaggerDocs ?? false;
  app.use(
    helmet({
      contentSecurityPolicy: allowDocs
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          }
        : {
            directives: {
              defaultSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          },
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );

  const bodyLimit = options?.bodyLimit ?? '1mb';
  app.use(
    express.json({
      limit: bodyLimit,
      verify: (req, _res, buf) => {
        (req as unknown as TracedRequest).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  app.enableCors({ origin: corsOrigins, credentials: true });
  if (useValidationPipe) {
    app.useGlobalPipes(createCommonValidationPipe());
  }
  app.enableShutdownHooks();

  const server = app.getHttpServer() as {
    requestTimeout?: number;
    headersTimeout?: number;
    keepAliveTimeout?: number;
  } | null;
  if (server && typeof server === 'object') {
    server.requestTimeout = 30_000;
    server.headersTimeout = 10_000;
    server.keepAliveTimeout = 65_000;
  }
}
