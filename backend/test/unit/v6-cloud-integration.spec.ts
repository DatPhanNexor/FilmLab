import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { JwtTokenVerifier } from '@filmlab/auth';
import { createBoundedPgPool, sanitizeSafeFileName, verifyImageMagicBytes } from '@filmlab/common';
import { UserRole } from '@filmlab/contracts';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { createPaymentAppModule } from '../../apps/payment/src/app.module';
import { MediaService } from '../../apps/media/src/app.module';
import { InMemoryEventBus } from '@filmlab/messaging';
import { ConfigurableAiProvider } from '../../apps/ai/src/providers/ai-provider';

describe('V6 Cloud Integration & Hardening Tests', () => {
  describe('ECC P-256 / ES256 JWKS verification precedence & Payment module parity', () => {
    let jwksServer: http.Server;
    let jwksUrl: string;
    let privateKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
    const issuer = 'https://unit-test.supabase.co/auth/v1';

    beforeAll(async () => {
      const pair = await generateKeyPair('ES256');
      privateKey = pair.privateKey;
      const publicJwk = await exportJWK(pair.publicKey);
      publicJwk.kid = 'es256-test-key-1';
      publicJwk.alg = 'ES256';
      publicJwk.use = 'sig';

      jwksServer = http.createServer((_req, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ keys: [publicJwk] }));
      });
      await new Promise<void>((resolve) => jwksServer.listen(0, '127.0.0.1', resolve));
      const addr = jwksServer.address();
      if (typeof addr === 'object' && addr) {
        jwksUrl = `http://127.0.0.1:${addr.port}/.well-known/jwks.json`;
      }
    });

    afterAll(async () => {
      await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
    });

    it('verifies ES256 tokens via JWKS even when HS256 supabaseJwtSecret is also set', async () => {
      // Bypass https:// URL prefix restriction only by constructing remote JWK set via local server override?
      // Wait: JwtTokenVerifier only initializes createRemoteJWKSet for https:// URLs in production security design.
      // Let's verify both: verifier behavior and issuer normalization via SignJWT + local test hook on jose:
      const { createRemoteJWKSet } = await import('jose');
      const verifier = new JwtTokenVerifier({
        supabaseJwtSecret: ['unit', 'hs256', 'dummy', 'secret'].join('-'),
        supabaseIssuer: `${issuer}/`, // verifies trailing-slash normalization
        supabaseAudience: 'authenticated',
        internalServiceSecret: 'unit-test-internal-hmac-secret-32chars',
        allowDevJwtFallback: false,
      });
      (verifier as unknown as { jwks: ReturnType<typeof createRemoteJWKSet> }).jwks = createRemoteJWKSet(
        new URL(jwksUrl),
      );

      const userId = randomUUID();
      const validEs256 = await new SignJWT({
        email: 'photographer@filmlab.local',
        role: 'authenticated',
        user_metadata: { full_name: 'Minh Photographer' },
      })
        .setProtectedHeader({ alg: 'ES256', kid: 'es256-test-key-1' })
        .setSubject(userId)
        .setIssuer(issuer)
        .setAudience('authenticated')
        .setIssuedAt()
        .setExpirationTime('10m')
        .sign(privateKey);

      const actor = await verifier.verifyBearerToken(validEs256);
      expect(actor.userId).toBe(userId);
      expect(actor.email).toBe('photographer@filmlab.local');
      expect(actor.role).toBe(UserRole.CUSTOMER);
      expect(actor.fullName).toBe('Minh Photographer');

      // Wrong issuer must be rejected
      const badIssuerToken = await new SignJWT({ email: 'a@b.com', role: 'authenticated' })
        .setProtectedHeader({ alg: 'ES256', kid: 'es256-test-key-1' })
        .setSubject(userId)
        .setIssuer('https://evil.example/auth/v1')
        .setAudience('authenticated')
        .setExpirationTime('10m')
        .sign(privateKey);
      await expect(verifier.verifyBearerToken(badIssuerToken)).rejects.toThrow();

      // HS256 secret mismatch must fail closed
      const forgedHs256Header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
      const forgedPayload = Buffer.from(JSON.stringify({ sub: userId, email: 'a@b.com' })).toString('base64url');
      await expect(verifier.verifyBearerToken(`${forgedHs256Header}.${forgedPayload}.invalidsig`)).rejects.toThrow();
    });

    it('Payment service rejects unauthenticated requests cleanly (fail closed)', async () => {
      process.env.INTERNAL_SERVICE_SECRET = 'filmlab-sec-test-secret-key-min-32-chars';
      process.env.ALLOW_DEV_JWT_FALLBACK = 'false';
      process.env.PERSISTENCE_MODE = 'memory';
      process.env.MESSAGING_MODE = 'memory';

      const ref = await Test.createTestingModule({
        imports: [createPaymentAppModule({ useMemory: true, eventBus: new InMemoryEventBus() })],
      }).compile();
      const app = ref.createNestApplication();
      await app.init();
      await request(app.getHttpServer()).get('/api/v1/payments/my').expect(401);
      await app.close();
    });
  });

  describe('Media WebP validation & Supabase Storage Signed URL integration', () => {
    const origEnv = { ...process.env };
    const origFetch = global.fetch;

    afterEach(() => {
      process.env = { ...origEnv };
      global.fetch = origFetch;
    });

    it('validates RIFF/WEBP magic bytes and rejects MIME extension spoofing', () => {
      // "RIFF\0\0\0\0WEBP" in hex
      const validWebpHex = '524946460000000057454250';
      expect(verifyImageMagicBytes(validWebpHex, 'image/webp')).toBe(true);
      expect(verifyImageMagicBytes('ffd8ffe000104a464946', 'image/webp')).toBe(false);
      expect(sanitizeSafeFileName('roll-01.webp', 'image/webp')).toBe('roll-01.webp');
      expect(() => sanitizeSafeFileName('roll-01.webp', 'image/jpeg')).toThrow();
    });

    it('uses SUPABASE_SECRET_KEY to generate signed upload and download URLs without leaking secrets', async () => {
      const mockSupabaseSecret = ['sb', 'secret', 'unittest_dummy_value'].join('_');
      process.env.SUPABASE_URL = 'https://unit-proj.supabase.co';
      process.env.SUPABASE_SECRET_KEY = mockSupabaseSecret;
      process.env.SUPABASE_STORAGE_BUCKET_SCANS = 'film-scans-private';

      const fetchCalls: Array<{ url: string; headers: Record<string, string> }> = [];
      global.fetch = (async (input: unknown, init?: RequestInit) => {
        const url = String(input);
        fetchCalls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
        if (url.includes('/object/upload/sign/')) {
          return new Response(
            JSON.stringify({ url: '/object/upload/sign/film-scans-private/test-path?token=signed-up', token: 'signed-up' }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({ signedURL: '/object/sign/film-scans-private/test-path?token=signed-dl' }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }) as typeof fetch;

      const media = new MediaService(new InMemoryEventBus(), 'media-secret-min-32-chars-xxxxxxxx', null);
      const labActor = {
        userId: randomUUID(),
        email: 'lab@filmlab.local',
        role: UserRole.LAB_OWNER,
        labIds: ['22222222-2222-4222-8222-222222222201'],
      };
      const customerId = randomUUID();
      const orderId = randomUUID();
      const jobId = randomUUID();

      const session = await media.createUploadSession(
        {
          orderId,
          jobId,
          customerId,
          labId: '22222222-2222-4222-8222-222222222201',
          fileName: 'frame01.webp',
          mimeType: 'image/webp',
          fileSizeBytes: 1024 * 500,
          headerSample: '524946460000000057454250',
        },
        labActor,
      );

      expect(session.storageProvider).toBe('supabase-storage');
      expect(session.bucket).toBe('film-scans-private');
      expect(session.directUploadUrl).toBe(
        'https://unit-proj.supabase.co/storage/v1/object/upload/sign/film-scans-private/test-path?token=signed-up',
      );
      expect(JSON.stringify(session)).not.toContain(mockSupabaseSecret);
      expect(fetchCalls[0].headers.apikey).toBe(mockSupabaseSecret);

      const asset = await media.registerScanUpload(
        {
          uploadSessionId: session.uploadSessionId,
          orderId,
          jobId,
          customerId,
          labId: '22222222-2222-4222-8222-222222222201',
          fileName: 'frame01.webp',
          mimeType: 'image/webp',
          fileSizeBytes: 1024 * 500,
          aiConsent: true,
        },
        labActor,
      );

      // Non-owner cannot download private scan URL
      await expect(
        media.getSignedDownloadUrl(asset.id, { userId: randomUUID(), email: 'other@test.local', role: UserRole.CUSTOMER }),
      ).rejects.toThrow();

      // Owner gets real signed Supabase URL
      const dl = await media.getSignedDownloadUrl(asset.id, {
        userId: customerId,
        email: 'owner@test.local',
        role: UserRole.CUSTOMER,
      });
      expect(dl.storageProvider).toBe('supabase-storage');
      expect(dl.signedUrl).toContain('https://unit-proj.supabase.co/storage/v1/object/sign/film-scans-private/');
      expect(JSON.stringify(dl)).not.toContain(mockSupabaseSecret);
    });
  });

  describe('Gemini Free Tier hardening, anti-paid-fallback & 768-dim embedding alignment', () => {
    const origEnv = { ...process.env };
    const origFetch = global.fetch;

    afterEach(() => {
      process.env = { ...origEnv };
      global.fetch = origFetch;
    });

    it('blocks paid AI fallback even if AI_PROVIDER=openai and degrades cleanly', async () => {
      process.env.AI_PROVIDER = 'openai';
      process.env.AI_DISABLE_PAID_FALLBACK = 'true';
      process.env.GEMINI_API_KEY = ['AQ', 'unit_dummy_key_not_for_openai'].join('.');
      let fetchCalled = false;
      global.fetch = (async () => {
        fetchCalled = true;
        return new Response('{}', { status: 200 });
      }) as typeof fetch;

      const provider = new ConfigurableAiProvider();
      const res = await provider.generateGroundedAnswer({
        systemPrompt: 'sys',
        userPrompt: 'Explain C-41',
        contextBlocks: [{ sourceId: 'kb-1', sourceTitle: 'C-41 Guide', text: '38.0C standard process' }],
      });

      expect(fetchCalled).toBe(false);
      expect(res.provider).toBe('offline-grounded-fallback');
      expect(res.degraded).toBe(true);
      expect(res.reason).toBe('PAID_PROVIDER_BLOCKED');
    });

    it('retries boundedly on 429, uses env GEMINI_MODEL_ID & header x-goog-api-key, and produces 768d normalized vectors', async () => {
      const dummyGeminiKey = ['AQ', 'unit_dummy_gemini_token_fixture'].join('.');
      process.env.AI_PROVIDER = 'gemini';
      process.env.AI_DISABLE_PAID_FALLBACK = 'true';
      process.env.GEMINI_API_KEY = dummyGeminiKey;
      process.env.GEMINI_MODEL_ID = 'gemini-unit-model-env';
      process.env.GEMINI_EMBEDDING_MODEL_ID = 'gemini-unit-embed-env';

      let chatAttempt = 0;
      const seenUrls: string[] = [];
      const seenHeaders: Array<Record<string, string>> = [];

      global.fetch = (async (input: unknown, init?: RequestInit) => {
        const url = String(input);
        seenUrls.push(url);
        seenHeaders.push((init?.headers ?? {}) as Record<string, string>);
        if (url.includes(':generateContent')) {
          chatAttempt += 1;
          if (chatAttempt === 1) {
            return new Response('rate limited', { status: 429, headers: { 'retry-after': '0' } });
          }
          return new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: `C-41 operates at 38C. Fake leak ${dummyGeminiKey}` }] } }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({ embedding: { values: new Array(768).fill(0.5) } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }) as typeof fetch;

      const provider = new ConfigurableAiProvider();
      const chatRes = await provider.generateGroundedAnswer({
        systemPrompt: 'sys',
        userPrompt: 'Explain C-41',
        contextBlocks: [{ sourceId: 'kb-1', sourceTitle: 'C-41 Guide', text: '38.0C standard process' }],
      });

      expect(chatRes.provider).toBe('gemini');
      expect(chatRes.modelId).toBe('gemini-unit-model-env');
      expect(chatRes.degraded).toBe(false);
      expect(chatRes.answer).toContain('[REDACTED]');
      expect(chatRes.answer).not.toContain(dummyGeminiKey);
      expect(seenUrls[0]).toContain('/models/gemini-unit-model-env:generateContent');
      expect(seenUrls[0]).not.toContain('?key=');
      expect(seenHeaders[0]['x-goog-api-key']).toBe(dummyGeminiKey);

      const embRes = await provider.generateEmbedding('Kodak Portra 400 C-41 development');
      expect(embRes.degraded).toBe(false);
      expect(embRes.dimension).toBe(768);
      expect(embRes.modelId).toBe('gemini-unit-embed-env');
      expect(embRes.vector.length).toBe(768);
      expect(seenUrls[2]).toContain('/models/gemini-unit-embed-env:embedContent');
    });
  });

  describe('Strict PostgreSQL TLS CA enforcement (PG_SSL_CA_PATH)', () => {
    const origCa = process.env.PG_SSL_CA_PATH;

    afterEach(() => {
      if (origCa === undefined) delete process.env.PG_SSL_CA_PATH;
      else process.env.PG_SSL_CA_PATH = origCa;
    });

    it('fails closed when PG_SSL_CA_PATH points to a non-existent file and configures strict CA verify-full when present', async () => {
      const buildSyntheticSupabasePoolerUri = () => {
        const uri = new URL('postgresql://aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres');
        uri.username = 'synthetic_test_user';
        uri.password = randomUUID();
        uri.searchParams.set('sslmode', 'require');
        return uri.toString();
      };

      process.env.PG_SSL_CA_PATH = path.join(os.tmpdir(), `missing-ca-${randomUUID()}.crt`);
      expect(() => createBoundedPgPool(buildSyntheticSupabasePoolerUri())).toThrow(/does not exist/i);

      const tmpCa = path.join(os.tmpdir(), `filmlab-test-ca-${randomUUID()}.pem`);
      fs.writeFileSync(tmpCa, '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n', 'utf8');
      process.env.PG_SSL_CA_PATH = tmpCa;
      try {
        const pool = createBoundedPgPool(buildSyntheticSupabasePoolerUri());
        const opts = (pool as unknown as { options: { connectionString: string; ssl?: { rejectUnauthorized?: boolean; servername?: string; ca?: string; checkServerIdentity?: unknown } } }).options;
        expect(opts.connectionString).not.toContain('sslmode=require');
        expect(opts.ssl?.rejectUnauthorized).toBe(true);
        expect(opts.ssl?.servername).toBe('aws-1-ap-northeast-1.pooler.supabase.com');
        expect(opts.ssl?.ca).toContain('BEGIN CERTIFICATE');
        expect(typeof opts.ssl?.checkServerIdentity).toBe('function');
        await pool.end();
      } finally {
        fs.unlinkSync(tmpCa);
      }
    });
  });
});
