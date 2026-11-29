import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { signInternalServiceToken, signTestJwt } from '@filmlab/auth';
import { InMemoryEventBus } from '@filmlab/messaging';
import { DeliveryMethod, FilmJobStage, UserRole } from '@filmlab/contracts';
import { createLabAppModule } from '../../apps/lab/src/app.module';
import { createOrderAppModule } from '../../apps/order/src/app.module';
import { HttpLabClient } from '../../apps/order/src/infrastructure/order.repository';
import { createWorkflowAppModule } from '../../apps/workflow/src/app.module';
import { createMediaAppModule } from '../../apps/media/src/app.module';
import { createPaymentAppModule } from '../../apps/payment/src/app.module';
import { createLogisticsAppModule } from '../../apps/logistics/src/app.module';
import { createMarketplaceAppModule } from '../../apps/marketplace/src/app.module';
import { createCommunityAppModule } from '../../apps/community/src/app.module';
import { createReviewAppModule } from '../../apps/review/src/app.module';
import { createAiAppModule } from '../../apps/ai/src/app.module';
import { createNotificationAppModule } from '../../apps/notification/src/app.module';

const JWT_SECRET = 'filmlab-dev-jwt-secret-change-in-production-32chars';
const INTERNAL_SECRET = 'filmlab-internal-service-secret-change-in-prod-32chars';

async function bootApp(moduleCls: unknown): Promise<INestApplication> {
  const mod = await Test.createTestingModule({ imports: [moduleCls as never] }).compile();
  const app = mod.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  return app;
}

describe('FilmLab V11 — Complete 6 Core Business Flows Integration Verification', () => {
  const eventBus = new InMemoryEventBus();

  let labApp: INestApplication;
  let orderApp: INestApplication;
  let workflowApp: INestApplication;
  let mediaApp: INestApplication;
  let paymentApp: INestApplication;
  let logisticsApp: INestApplication;
  let marketplaceApp: INestApplication;
  let communityApp: INestApplication;
  let reviewApp: INestApplication;
  let aiApp: INestApplication;
  let notificationApp: INestApplication;

  let labUrl: string;
  let adminToken: string;
  let labOwnerToken: string;
  let customerToken: string;
  let otherUserToken: string;
  let expertToken: string;
  let courierToken: string;

  const adminId = randomUUID();
  const labOwnerId = randomUUID();
  const customerId = randomUUID();
  const otherUserId = randomUUID();
  const expertId = randomUUID();
  const courierId = randomUUID();

  let approvedLabId: string;
  let serviceId: string;
  let orderId: string;
  let jobId: string;

  beforeAll(async () => {
    process.env.ALLOW_DEV_JWT_FALLBACK = 'true';
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    process.env.INTERNAL_SERVICE_SECRET = INTERNAL_SECRET;
    process.env.PERSISTENCE_MODE = 'memory';
    process.env.MESSAGING_MODE = 'memory';
    process.env.AI_PROVIDER = 'mock';
    delete process.env.GEMINI_API_KEY;

    [adminToken, labOwnerToken, customerToken, otherUserToken, expertToken, courierToken] = await Promise.all([
      signTestJwt({ userId: adminId, email: 'admin@v11.test', role: UserRole.ADMIN }, JWT_SECRET),
      signTestJwt({ userId: labOwnerId, email: 'owner@v11.test', role: UserRole.LAB_OWNER }, JWT_SECRET),
      signTestJwt({ userId: customerId, email: 'customer@v11.test', role: UserRole.CUSTOMER }, JWT_SECRET),
      signTestJwt({ userId: otherUserId, email: 'other@v11.test', role: UserRole.CUSTOMER }, JWT_SECRET),
      signTestJwt({ userId: expertId, email: 'expert@v11.test', role: UserRole.EXPERT }, JWT_SECRET),
      signTestJwt({ userId: courierId, email: 'courier@v11.test', role: UserRole.DELIVERY_PARTNER }, JWT_SECRET),
    ]);

    labApp = await bootApp(createLabAppModule({ useMemory: true }));
    await labApp.listen(0, '127.0.0.1');
    const addr = labApp.getHttpServer().address() as { port: number };
    labUrl = `http://127.0.0.1:${addr.port}`;
    process.env.LAB_SERVICE_URL = labUrl;

    orderApp = await bootApp(
      createOrderAppModule({
        useMemory: true,
        eventBus,
        labClient: new HttpLabClient(labUrl, INTERNAL_SECRET),
      }),
    );
    workflowApp = await bootApp(createWorkflowAppModule({ useMemory: true, eventBus }));
    mediaApp = await bootApp(createMediaAppModule({ useMemory: true }));
    paymentApp = await bootApp(createPaymentAppModule({ useMemory: true, eventBus, webhookSecret: INTERNAL_SECRET }));
    logisticsApp = await bootApp(createLogisticsAppModule({ useMemory: true, eventBus }));
    marketplaceApp = await bootApp(createMarketplaceAppModule({ useMemory: true }));
    communityApp = await bootApp(createCommunityAppModule({ useMemory: true, eventBus }));
    reviewApp = await bootApp(createReviewAppModule({ useMemory: true, eventBus }));
    aiApp = await bootApp(createAiAppModule({ useMemory: true, eventBus }));
    notificationApp = await bootApp(createNotificationAppModule({ useMemory: true, eventBus }));
  });

  afterAll(async () => {
    await Promise.all([
      labApp?.close(),
      orderApp?.close(),
      workflowApp?.close(),
      mediaApp?.close(),
      paymentApp?.close(),
      logisticsApp?.close(),
      marketplaceApp?.close(),
      communityApp?.close(),
      reviewApp?.close(),
      aiApp?.close(),
      notificationApp?.close(),
    ]);
  });

  it('Flow 1: Lab discovery -> Geo Haversine filter -> AI Hard-Constraint Recommendation -> Detail', async () => {
    const createLab = await request(labApp.getHttpServer())
      .post('/api/v1/labs')
      .set('Authorization', `Bearer ${labOwnerToken}`)
      .send({
        name: 'Saigon V11 Darkroom',
        city: 'Ho Chi Minh City',
        address: '100 Le Loi, District 1',
        latitude: 10.7769,
        longitude: 106.7009,
        supportedFormats: ['35mm', '120'],
        supportedProcesses: ['C-41', 'B&W'],
        supportsPickup: true,
        avgTurnaroundHours: 24,
      })
      .expect(201);
    approvedLabId = createLab.body.id;

    await request(labApp.getHttpServer())
      .patch(`/api/v1/admin/labs/${approvedLabId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' })
      .expect(200);

    const svc = await request(labApp.getHttpServer())
      .post(`/api/v1/labs/${approvedLabId}/services`)
      .set('Authorization', `Bearer ${labOwnerToken}`)
      .send({
        name: 'C-41 35mm Dev + Noritsu Scan',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'HIGH_RES',
        priceVnd: 85000,
        turnaroundHours: 24,
      })
      .expect(201);
    serviceId = svc.body.id;

    const geoList = await request(labApp.getHttpServer())
      .get('/api/v1/labs?lat=10.7829&lng=106.7009&radiusKm=10&sortBy=nearest')
      .expect(200);
    expect(geoList.body.data.length).toBeGreaterThanOrEqual(1);
    expect(geoList.body.data[0].distanceMode).toBe('STRAIGHT_LINE_HAVERSINE');

    const rec = await request(aiApp.getHttpServer())
      .post('/api/v1/ai/recommendations/labs')
      .send({
        filmFormat: '35mm',
        processType: 'C-41',
        preferredCity: 'Ho Chi Minh City',
        strategy: 'hybrid',
        candidates: [
          {
            labId: approvedLabId,
            name: 'Saigon V11 Darkroom',
            city: 'Ho Chi Minh City',
            supportedFormats: ['35mm', '120'],
            supportedProcesses: ['C-41', 'B&W'],
            ratingAvg: 4.9,
            minPriceVnd: 85000,
            avgTurnaroundHours: 24,
            reviewCount: 40,
          },
          {
            labId: randomUUID(),
            name: 'B&W Only Lab',
            city: 'Ho Chi Minh City',
            supportedFormats: ['35mm'],
            supportedProcesses: ['B&W'],
            ratingAvg: 5.0,
            minPriceVnd: 50000,
            avgTurnaroundHours: 12,
            reviewCount: 100,
          },
        ],
      })
      .expect(201);
    expect(rec.body.results).toHaveLength(1);
    expect(rec.body.results[0].labId).toBe(approvedLabId);
    expect(rec.body.excludedIncompatibleCount).toBe(1);
  });

  it('Flow 2 & Flow 3: Booking -> Sandbox Payment Webhook -> Logistics Pickup -> Confirm -> 8-Stage Darkroom -> Completed', async () => {
    const orderRes = await request(orderApp.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', 'v11-flow2-idem-key')
      .send({
        labId: approvedLabId,
        deliveryMethod: DeliveryMethod.PICKUP,
        pickupAddress: '12 Nguyen Hue, Q1',
        items: [{ labServiceId: serviceId, filmStock: 'Kodak Portra 400', quantity: 1 }],
      })
      .expect(201);
    orderId = orderRes.body.id;
    expect(orderRes.body.totalAmountVnd).toBe(85000);

    // Sandbox payment intent + signed HMAC webhook
    const payIntent = await request(paymentApp.getHttpServer())
      .post('/api/v1/payments/intents')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId, labId: approvedLabId, amountVnd: 85000 })
      .expect(201);
    expect(payIntent.body.platformFeeVnd).toBe(4250);

    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', INTERNAL_SECRET)
      .update(`${ts}.${payIntent.body.providerRef}:SUCCEEDED`)
      .digest('hex');
    const webhookRes = await request(paymentApp.getHttpServer())
      .post('/api/v1/payments/webhooks/sandbox')
      .set('x-filmlab-signature', sig)
      .set('x-filmlab-timestamp', ts)
      .set('x-filmlab-event-id', `evt-${randomUUID()}`)
      .send({ providerRef: payIntent.body.providerRef, outcome: 'SUCCEEDED' })
      .expect(201);
    expect(webhookRes.body.payment.status).toBe('PAID');

    // Pickup logistics shipment -> Delivery Partner updates status
    const shipRes = await request(logisticsApp.getHttpServer())
      .post('/api/v1/logistics/shipments')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId,
        labId: approvedLabId,
        pickupAddress: '12 Nguyen Hue, Q1',
        deliveryAddress: '100 Le Loi, District 1',
      })
      .expect(201);
    await request(logisticsApp.getHttpServer())
      .patch(`/api/v1/logistics/shipments/${shipRes.body.id}/status`)
      .set('Authorization', `Bearer ${courierToken}`)
      .send({ status: 'DELIVERED_TO_LAB' })
      .expect(200);

    // Lab confirms order -> EventBus initializes film_job in Workflow + Notification
    await request(orderApp.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${labOwnerToken}`)
      .send({ reason: 'Roll received cleanly' })
      .expect(200);

    const jobsRes = await request(workflowApp.getHttpServer())
      .get(`/api/v1/workflows/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(jobsRes.body).toHaveLength(1);
    jobId = jobsRes.body[0].id;

    // Progress through all remaining 7 darkroom stages
    const stages = [
      FilmJobStage.RECEIVED,
      FilmJobStage.DEVELOPING,
      FilmJobStage.WASHING,
      FilmJobStage.DRYING,
      FilmJobStage.SCANNING,
      FilmJobStage.QC,
      FilmJobStage.COMPLETED,
    ];
    for (const stage of stages) {
      await request(workflowApp.getHttpServer())
        .patch(`/api/v1/workflows/jobs/${jobId}/stage`)
        .set('Authorization', `Bearer ${labOwnerToken}`)
        .send({ stage, note: `Completed ${stage}` })
        .expect(200);
    }

    // Order is automatically COMPLETED via workflow.completed.v1 event
    const finalOrder = await request(orderApp.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(finalOrder.body.status).toBe('COMPLETED');
  });

  it('Flow 4: Authorized scan upload -> Customer Notification -> Owner-only Signed URL (BOLA 403) -> Album & AI Consent', async () => {
    const upload = await request(mediaApp.getHttpServer())
      .post('/api/v1/media/scans')
      .set('Authorization', `Bearer ${labOwnerToken}`)
      .send({
        orderId,
        jobId,
        customerId,
        labId: approvedLabId,
        fileName: 'portra400_frame01.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 2_400_000,
        filmStock: 'Kodak Portra 400',
        camera: 'Petri MF-101',
        aiConsent: false,
      })
      .expect(201);
    const scanId = upload.body.id;

    // Unauthorized other customer cannot obtain signed URL (BOLA 403)
    await request(mediaApp.getHttpServer())
      .get(`/api/v1/media/scans/${scanId}/signed-url`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .expect(403);

    // Owner gets 15-min signed URL
    const signed = await request(mediaApp.getHttpServer())
      .get(`/api/v1/media/scans/${scanId}/signed-url`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(signed.body.signedUrl).toBeTruthy();

    // Album creation + assign scan + enable AI consent
    const album = await request(mediaApp.getHttpServer())
      .post('/api/v1/media/albums')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ title: 'Saigon Roll #1' })
      .expect(201);

    const updated = await request(mediaApp.getHttpServer())
      .patch(`/api/v1/media/scans/${scanId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ albumId: album.body.id, aiConsent: true })
      .expect(200);
    expect(updated.body.aiConsent).toBe(true);
    expect(updated.body.albumId).toBe(album.body.id);

    // Customer received workflow notifications
    const notifs = await request(notificationApp.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(notifs.body.length).toBeGreaterThanOrEqual(1);

    // AI CV check succeeds ONLY when aiConsent=true and rejects aiConsent=false
    await request(aiApp.getHttpServer())
      .post('/api/v1/ai/cv/scan-quality')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ assetId: scanId, aiConsent: false, sampleLuminanceValues: [40, 120, 210] })
      .expect(403);

    const cvOk = await request(aiApp.getHttpServer())
      .post('/api/v1/ai/cv/scan-quality')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ assetId: scanId, aiConsent: true, sampleLuminanceValues: [40, 120, 210, 95, 160] })
      .expect(201);
    expect(cvOk.body.methodology).toBe('HEURISTIC_IMAGE_PROCESSING');
    expect(cvOk.body.onnxModelInference.status).toBe('NOT_EVALUATED');
  });

  it('Flow 5: Marketplace Listing -> Sandbox Offer -> Seller Accepts (Listing SOLD) -> Eligible Seller Review', async () => {
    const listing = await request(marketplaceApp.getHttpServer())
      .post('/api/v1/marketplace/listings')
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({
        title: 'Minolta X-300 + MD 50mm f/1.7',
        category: 'CAMERA',
        listingType: 'SALE',
        priceVnd: 3200000,
        condition: 'MINT',
      })
      .expect(201);

    // Buyer submits Sandbox purchase offer
    const offer = await request(marketplaceApp.getHttpServer())
      .post(`/api/v1/marketplace/listings/${listing.body.id}/transactions`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ offerType: 'PURCHASE', offerPriceVnd: 3000000, note: 'Can inspect in District 1' })
      .expect(201);
    expect(offer.body.status).toBe('PENDING_SANDBOX');

    // Buyer cannot accept their own offer (RBAC/Ownership 403)
    await request(marketplaceApp.getHttpServer())
      .patch(`/api/v1/marketplace/transactions/${offer.body.id}/status`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: 'ACCEPTED' })
      .expect(403);

    // Seller accepts offer -> transaction ACCEPTED & listing transitions to SOLD
    const accepted = await request(marketplaceApp.getHttpServer())
      .patch(`/api/v1/marketplace/transactions/${offer.body.id}/status`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);
    expect(accepted.body.status).toBe('ACCEPTED');

    // Listing no longer appears in ACTIVE browse results
    const activeListings = await request(marketplaceApp.getHttpServer())
      .get('/api/v1/marketplace/listings')
      .expect(200);
    expect(activeListings.body.some((l: { id: string }) => l.id === listing.body.id)).toBe(false);

    // Buyer submits verified SELLER review
    const sellerRev = await request(reviewApp.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ targetType: 'SELLER', targetId: otherUserId, rating: 5, comment: 'Accurate camera condition' })
      .expect(201);
    expect(sellerRev.body.targetType).toBe('SELLER');
  });

  it('Flow 6: Expert Contribution -> Admin KB Approval -> EventBus -> Live AI RAG Retrieval with Citation', async () => {
    const uniqueTerm = 'Silbersalz35 Remjet Sodium Carbonate Bath';
    const article = await request(communityApp.getHttpServer())
      .post('/api/v1/community/articles')
      .set('Authorization', `Bearer ${expertToken}`)
      .send({
        title: 'ECN-2 Remjet Pre-Bath Chemistry Guide',
        category: 'TUTORIAL',
        content: `${uniqueTerm} requires an alkaline pre-bath at 27C before ECN-2 color development to cleanly remove carbon backing.`,
        tags: ['ECN-2', 'Remjet'],
      })
      .expect(201);
    expect(article.body.status).toBe('PUBLISHED');

    // Admin approves article for AI Knowledge Base -> emits community.knowledge-published.v1 -> AI Service ingests it live!
    await request(communityApp.getHttpServer())
      .patch(`/api/v1/community/articles/${article.body.id}/approve-kb`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Ask AI Assistant about the newly indexed Expert content
    const internalTok = signInternalServiceToken('test-runner', INTERNAL_SECRET);
    expect(internalTok).toBeTruthy();

    const aiReply = await request(aiApp.getHttpServer())
      .post('/api/v1/ai/assistant/ask')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ question: 'How does Silbersalz35 Remjet Sodium Carbonate Bath work?', lang: 'en' })
      .expect(201);
    expect(aiReply.body.sources.some((c: { sourceId: string }) => c.sourceId === article.body.id)).toBe(true);
  });
});
