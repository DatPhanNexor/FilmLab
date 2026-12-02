import { z } from 'zod';

export const SERVICE_DEFAULT_PORTS = {
  'api-gateway': 3000,
  profile: 3001,
  lab: 3002,
  order: 3003,
  workflow: 3004,
  media: 3005,
  payment: 3006,
  logistics: 3007,
  marketplace: 3008,
  community: 3009,
  review: 3010,
  ai: 3011,
  notification: 3012,
  'platform-operations': 3013,
} as const;

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DATABASE_URL: z.string().optional(),
  SUPABASE_DATABASE_URL: z.string().optional(),
  PG_SSL_CA_PATH: z.string().optional(),
  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: z.string().default('filmlab'),
  KAFKA_TOPIC_PREFIX: z.string().default('filmlab'),
  KAFKA_CONSUMER_GROUP_PREFIX: z.string().default('filmlab'),
  KAFKA_REPLICATION_FACTOR: z.coerce.number().int().min(1).max(5).default(1),
  KAFKA_SSL: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  KAFKA_SASL_MECHANISM: z.enum(['plain', 'scram-sha-256', 'scram-sha-512']).optional(),
  KAFKA_SASL_USERNAME: z.string().optional(),
  KAFKA_SASL_PASSWORD: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_JWT_SECRET: z.string().optional(),
  SUPABASE_JWKS_URL: z.string().optional(),
  SUPABASE_AUDIENCE: z.string().optional(),
  SUPABASE_STORAGE_BUCKET_SCANS: z.string().default('film-scans-private'),
  AI_DISABLE_PAID_FALLBACK: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),
  INTERNAL_SERVICE_SECRET: z.string().min(16).default('filmlab-local-internal-secret-32chars'),
  MEDIA_SIGNING_SECRET: z.string().min(16).optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000'),
  PERSISTENCE_MODE: z.enum(['prisma', 'memory']).default('prisma'),
  MESSAGING_MODE: z.enum(['kafka', 'memory']).default('kafka'),
  ALLOW_DEV_JWT_FALLBACK: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  PROFILE_SERVICE_URL: z.string().default('http://localhost:3001'),
  LAB_SERVICE_URL: z.string().default('http://localhost:3002'),
  ORDER_SERVICE_URL: z.string().default('http://localhost:3003'),
  WORKFLOW_SERVICE_URL: z.string().default('http://localhost:3004'),
  MEDIA_SERVICE_URL: z.string().default('http://localhost:3005'),
  PAYMENT_SERVICE_URL: z.string().default('http://localhost:3006'),
  LOGISTICS_SERVICE_URL: z.string().default('http://localhost:3007'),
  MARKETPLACE_SERVICE_URL: z.string().default('http://localhost:3008'),
  COMMUNITY_SERVICE_URL: z.string().default('http://localhost:3009'),
  REVIEW_SERVICE_URL: z.string().default('http://localhost:3010'),
  AI_SERVICE_URL: z.string().default('http://localhost:3011'),
  NOTIFICATION_SERVICE_URL: z.string().default('http://localhost:3012'),
  PLATFORM_OPS_SERVICE_URL: z.string().default('http://localhost:3013'),
});

export type BaseServiceConfig = z.infer<typeof baseEnvSchema> & {
  port: number;
  serviceName: string;
  corsOrigins: string[];
};

/** Returns bounded PostgreSQL connection pool size for the current service (PG_POOL_MAX, default 5). */
export function getPgPoolMax(env: NodeJS.ProcessEnv = process.env): number {
  return Math.max(1, Number(env.PG_POOL_MAX) || 5);
}

export function loadServiceConfig(
  serviceName: keyof typeof SERVICE_DEFAULT_PORTS,
  portEnvKey: string,
  env: NodeJS.ProcessEnv = process.env,
): BaseServiceConfig {
  const parsed = baseEnvSchema.parse(env);
  if (parsed.NODE_ENV === 'production') {
    if (parsed.ALLOW_DEV_JWT_FALLBACK) {
      throw new Error('ALLOW_DEV_JWT_FALLBACK must never be enabled in production');
    }
    if (
      parsed.INTERNAL_SERVICE_SECRET === 'filmlab-local-internal-secret-32chars' ||
      parsed.INTERNAL_SERVICE_SECRET.startsWith('CHANGE_ME') ||
      parsed.INTERNAL_SERVICE_SECRET.length < 32
    ) {
      throw new Error('INTERNAL_SERVICE_SECRET must be a strong >=32-char secret in production');
    }
  }

  const rawPort = env[portEnvKey] ?? env.PORT;
  const port = rawPort ? Number(rawPort) : SERVICE_DEFAULT_PORTS[serviceName];
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port for ${serviceName}: ${String(rawPort)}`);
  }

  const normalizedDatabaseUrl =
    parsed.DATABASE_URL && !parsed.DATABASE_URL.includes('CHANGE_ME')
      ? parsed.DATABASE_URL
      : parsed.SUPABASE_DATABASE_URL && !parsed.SUPABASE_DATABASE_URL.includes('YOUR_')
        ? parsed.SUPABASE_DATABASE_URL
        : parsed.DATABASE_URL;

  return {
    ...parsed,
    DATABASE_URL: normalizedDatabaseUrl,
    port,
    serviceName,
    corsOrigins: parsed.CORS_ALLOWED_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
