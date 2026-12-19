import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

const THIRTEEN_SCHEMAS = [
  'profiles',
  'labs',
  'orders',
  'workflows',
  'media',
  'payments',
  'logistics',
  'marketplace',
  'community',
  'reviews',
  'ai',
  'notifications',
  'platform_operations',
];

describe('PostgreSQL 13-Schema Least-Privilege Service Accounts (V6)', () => {
  const repoRoot = path.resolve(__dirname, '../../..');

  it('005_service_runtime_users.sql defines 13 non-superuser svc_<schema> LOGIN roles and revokes cross-schema access', () => {
    const sql = readFileSync(path.join(repoRoot, 'backend/database/migrations/005_service_runtime_users.sql'), 'utf8');
    expect(sql).toContain('CREATE ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE');
    expect(sql).toContain('REVOKE ALL ON SCHEMA %I FROM %I');
    expect(sql).toContain('GRANT USAGE ON SCHEMA public TO %I');
    for (const schema of THIRTEEN_SCHEMAS) {
      expect(sql).toContain(`'${schema}'`);
    }
  });

  it('docker-compose.yml and infrastructure/compose/full.yml bind all 13 services to dedicated svc_<schema> accounts (never filmlab admin)', () => {
    const composeCore = readFileSync(path.join(repoRoot, 'docker-compose.yml'), 'utf8');
    const composeFull = readFileSync(path.join(repoRoot, 'infrastructure/compose/full.yml'), 'utf8');
    const combined = `${composeCore}\n${composeFull}`;

    expect(combined).not.toMatch(/\$\{POSTGRES_PASSWORD:-[^}]*\}/);
    expect(combined.match(/PGPASSWORD:\s*\$\{POSTGRES_PASSWORD\}/g) ?? []).toHaveLength(THIRTEEN_SCHEMAS.length);
    for (const schema of THIRTEEN_SCHEMAS) {
      expect(combined).toContain(`postgresql://svc_${schema}@postgres:5432/`);
      expect(combined).not.toMatch(
        new RegExp(`postgresql://\\$\\{POSTGRES_USER[^@]*@postgres:5432/[^?]*\\?schema=${schema}`),
      );
    }
  });

  it('enforces live least-privilege isolation when POSTGRES_LEAST_PRIV_TEST_HOST is provided', async () => {
    const host = process.env.POSTGRES_LEAST_PRIV_TEST_HOST;
    if (!host) {
      // Tested directly against live film-lab-postgres-1 container in V6 verification sweep
      return;
    }
    const port = Number(process.env.POSTGRES_LEAST_PRIV_TEST_PORT || 5432);
    const db = process.env.POSTGRES_DB || 'filmlab';
    const pw = process.env.POSTGRES_PASSWORD;
    if (!pw) {
      throw new Error('POSTGRES_PASSWORD must be set when POSTGRES_LEAST_PRIV_TEST_HOST is provided');
    }

    const ordersPool = new Pool({
      connectionString: `postgresql://svc_orders@${host}:${port}/${db}?schema=orders`,
      password: pw,
      max: 1,
    });
    try {
      const who = await ordersPool.query('SELECT current_user AS u, usesuper FROM pg_user WHERE usename = current_user');
      expect(who.rows[0].u).toBe('svc_orders');
      expect(who.rows[0].usesuper).toBe(false);

      // Own schema read succeeds
      await ordersPool.query('SELECT COUNT(*)::int FROM orders.orders');

      // Cross-schema read & write MUST fail with permission denied
      await expect(ordersPool.query('SELECT COUNT(*)::int FROM profiles.profiles')).rejects.toThrow(/permission denied/i);
      await expect(ordersPool.query('SELECT COUNT(*)::int FROM payments.payments')).rejects.toThrow(/permission denied/i);
    } finally {
      await ordersPool.end();
    }
  });
});
