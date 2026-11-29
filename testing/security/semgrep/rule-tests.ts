// Semgrep rule validation fixtures for FilmLab custom DevSecOps rules.
// Run: docker run --rm -v "${PWD}:/src" semgrep/semgrep:latest semgrep --test --config /src/testing/security/semgrep/filmlab-security-rules.yml /src/testing/security/semgrep/rule-tests.ts

import { jwtVerify } from 'jose';
import type { Pool } from 'pg';

export async function unsafeSqlInterpolation(pool: Pool, column: string) {
  // ruleid: filmlab-sql-template-literal-query
  return pool.query(`SELECT id FROM orders.orders ORDER BY ${column}`, []);
}

export async function safeParameterizedSql(pool: Pool, orderId: string) {
  // ok: filmlab-sql-template-literal-query
  return pool.query('SELECT id FROM orders.orders WHERE id = $1', [orderId]);
}

export async function unsafeJwtVerify(token: string, key: Uint8Array) {
  // ruleid: filmlab-jwt-verify-missing-algorithms
  return jwtVerify(token, key, { issuer: 'filmlab' });
}

export async function safeJwtVerify(token: string, key: Uint8Array) {
  // ok: filmlab-jwt-verify-missing-algorithms
  return jwtVerify(token, key, { algorithms: ['HS256'], issuer: 'filmlab' });
}

export function unsafeTlsConfig() {
  // ruleid: filmlab-insecure-tls-verification-disabled
  return { rejectUnauthorized: false };
}

export function safeTlsConfig() {
  // ok: filmlab-insecure-tls-verification-disabled
  return { rejectUnauthorized: true };
}

export function unsafeGeminiUrl(model: string, apiKey: string) {
  // ruleid: filmlab-gemini-apikey-in-url
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
}

export function safeGeminiUrl(model: string) {
  // ok: filmlab-gemini-apikey-in-url
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

export async function unsafePrismaRaw(prisma: { $queryRawUnsafe: (q: string) => Promise<unknown> }, table: string) {
  // ruleid: filmlab-sql-raw-unsafe-prisma
  return prisma.$queryRawUnsafe(`SELECT * FROM ${table}`);
}
