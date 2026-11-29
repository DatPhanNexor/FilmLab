import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestTraceContext {
  requestId: string;
  correlationId: string;
}

const traceStorage = new AsyncLocalStorage<RequestTraceContext>();

export function runWithTraceContext<T>(ctx: RequestTraceContext, fn: () => T): T {
  return traceStorage.run(ctx, fn);
}

export function getTraceContext(): RequestTraceContext | undefined {
  return traceStorage.getStore();
}

const REDACTED_KEYS = new Set([
  'authorization',
  'password',
  'token',
  'secret',
  'apikey',
  'api_key',
  'jwt',
  'pickupaddress',
  'pickup_address',
  'scanurl',
  'scan_url',
  'paymentsecret',
  'webhooksecret',
  'x-filmlab-signature',
  'x-filmlab-timestamp',
  'gemini_api_key',
  'supabase_jwt_secret',
  'x-internal-service-token',
]);

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitiveData(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export class StructuredLogger {
  constructor(private readonly serviceName: string) {}

  private emit(level: 'debug' | 'info' | 'warn' | 'error', message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test' && level !== 'error') {
      return;
    }
    const trace = getTraceContext();
    const record = {
      timestamp: new Date().toISOString(),
      level,
      service: this.serviceName,
      requestId: trace?.requestId,
      correlationId: trace?.correlationId,
      message,
      ...(meta ? { meta: redactSensitiveData(meta) } : {}),
    };
    const serialized = JSON.stringify(record);
    if (level === 'error') {
      process.stderr.write(serialized + '\n');
    } else {
      process.stdout.write(serialized + '\n');
    }
  }

  debug(message: string, meta?: Record<string, unknown>) {
    this.emit('debug', message, meta);
  }
  info(message: string, meta?: Record<string, unknown>) {
    this.emit('info', message, meta);
  }
  warn(message: string, meta?: Record<string, unknown>) {
    this.emit('warn', message, meta);
  }
  error(message: string, meta?: Record<string, unknown>) {
    this.emit('error', message, meta);
  }
}

export interface ServiceHealthPayload {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  checks: Record<string, { status: 'up' | 'down' | 'memory'; detail?: string }>;
}

export function buildHealthPayload(
  service: string,
  checks: ServiceHealthPayload['checks'],
): ServiceHealthPayload {
  const anyDown = Object.values(checks).some((c) => c.status === 'down');
  return {
    status: anyDown ? 'degraded' : 'ok',
    service,
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    checks,
  };
}
