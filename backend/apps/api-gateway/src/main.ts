import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { loadServiceConfig } from '@filmlab/configuration';
import { configureStandardHttpApp } from '@filmlab/common';
import { StructuredLogger } from '@filmlab/observability';
import { AppModule } from './app.module';

function attachPlatformBusinessPaths(doc: ReturnType<typeof SwaggerModule.createDocument>) {
  const op = (tag: string, summary: string, secured = true) => ({
    tags: [tag],
    summary,
    ...(secured ? { security: [{ bearer: [] }] } : {}),
    responses: { '200': { description: 'OK' }, '401': { description: 'Unauthorized' }, '403': { description: 'Forbidden' } },
  });

  doc.paths = {
    ...doc.paths,
    '/api/v1/profiles/me': { get: op('01. Profile', 'Get current user profile'), put: op('01. Profile', 'Update own profile (non-role)') },
    '/api/v1/profiles/{id}': { get: op('01. Profile', 'Get profile by ID (self or ADMIN)') },
    '/api/v1/admin/users/{id}/role': { patch: op('01. Profile', 'Assign user role (ADMIN only)') },
    '/api/v1/labs': { get: op('02. Lab', 'Discover approved Film Labs', false), post: op('02. Lab', 'Register new Film Lab') },
    '/api/v1/labs/{id}': { get: op('02. Lab', 'Get Film Lab details & pricing', false), patch: op('02. Lab', 'Update Film Lab profile') },
    '/api/v1/labs/{id}/services': { get: op('02. Lab', 'List Lab service packages', false), post: op('02. Lab', 'Add Lab service package') },
    '/api/v1/admin/labs/{id}/approve': { patch: op('02. Lab', 'Approve or reject Film Lab (ADMIN)') },
    '/api/v1/orders': { post: op('03. Order', 'Create multi-roll order (server price snapshot)') },
    '/api/v1/orders/my': { get: op('03. Order', 'List customer own orders') },
    '/api/v1/orders/{id}': { get: op('03. Order', 'Get order details & history') },
    '/api/v1/lab/orders': { get: op('03. Order', 'List Film Lab orders') },
    '/api/v1/orders/{id}/confirm': { patch: op('03. Order', 'Confirm order & emit order.confirmed.v1') },
    '/api/v1/orders/{id}/reject': { patch: op('03. Order', 'Reject pending order') },
    '/api/v1/orders/{id}/cancel': { patch: op('03. Order', 'Cancel pending order') },
    '/api/v1/workflows/orders/{orderId}': { get: op('04. Workflow', 'Get per-roll film jobs for order') },
    '/api/v1/workflows/jobs/{jobId}/stage': { patch: op('04. Workflow', 'Advance film job stage (8-stage SM)') },
    '/api/v1/workflows/lab/{labId}': { get: op('04. Workflow', 'Get Lab Kanban workflow board') },
    '/api/v1/media/scans': { post: op('05. Media', 'Register private scan upload') },
    '/api/v1/media/scans/upload-session': { post: op('05. Media', 'Create HMAC-signed direct scan upload session (up to 50MB)') },
    '/api/v1/media/scans/{id}/signed-url': { get: op('05. Media', 'Generate time-limited signed URL') },
    '/api/v1/media/archive': { get: op('05. Media', 'Search Digital Film Archive') },
    '/api/v1/payments/intents': { post: op('06. Payment', 'Create sandbox payment intent') },
    '/api/v1/payments/webhooks/sandbox': { post: op('06. Payment', 'Process HMAC-signed sandbox webhook', false) },
    '/api/v1/logistics/shipments': { get: op('07. Logistics', 'List shipments'), post: op('07. Logistics', 'Create pickup/delivery shipment') },
    '/api/v1/marketplace/listings': { get: op('08. Marketplace', 'Search gear listings', false), post: op('08. Marketplace', 'Create listing') },
    '/api/v1/community/articles': { get: op('09. Community', 'List published articles', false), post: op('09. Community', 'Publish article/tutorial') },
    '/api/v1/community/articles/{id}/approve-kb': { patch: op('09. Community', 'Approve article for AI KB (ADMIN)') },
    '/api/v1/reviews': { get: op('10. Review', 'List verified reviews', false), post: op('10. Review', 'Submit review') },
    '/api/v1/ai/assistant/ask': { post: op('11. AI', 'Ask RAG Photography Assistant') },
    '/api/v1/ai/recommendations/labs': { post: op('11. AI', 'Hard-constraint Lab Recommendation Engine') },
    '/api/v1/ai/semantic-search': { post: op('11. AI', 'Hybrid Vector + Lexical Semantic Search') },
    '/api/v1/ai/knowledge-graph/neighbors': { get: op('11. AI', 'Query Film Photography Knowledge Graph') },
    '/api/v1/ai/cv/scan-quality': { post: op('11. AI', 'Consented Scan Quality Heuristic + ONNX Assessment') },
    '/api/v1/notifications': { get: op('12. Notification', 'List user event notifications') },
    '/api/v1/platform/disputes': { get: op('13. Platform Ops', 'List disputes (ADMIN)'), post: op('13. Platform Ops', 'Submit dispute') },
  };
  return doc;
}

async function bootstrap() {
  const config = loadServiceConfig('api-gateway', 'API_GATEWAY_PORT');
  const logger = new StructuredLogger('api-gateway');
  const app = await NestFactory.create(AppModule, { logger: false, bodyParser: false });
  configureStandardHttpApp(app, config.corsOrigins, false, {
    allowSwaggerDocs: true,
    trustProxyHops: config.TRUST_PROXY_HOPS,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('FilmLab Enterprise AI Platform — Unified API Gateway')
    .setDescription(
      'Unified API Gateway (Port 3000) routing to all 13 independent FilmLab Business Microservices (Phase 1 Core :3001-:3004 + Phase 2 Extended :3005-:3013).',
    )
    .setVersion('2.0.0')
    .addBearerAuth()
    .build();
  const doc = attachPlatformBusinessPaths(SwaggerModule.createDocument(app, swaggerConfig));
  SwaggerModule.setup('docs', app, doc);

  await app.listen(config.port);
  logger.info('API Gateway started', { port: config.port });
}

bootstrap();
