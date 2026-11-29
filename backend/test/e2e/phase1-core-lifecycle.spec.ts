import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import {
  DeliveryMethod,
  DOMAIN_EVENTS,
  FILM_JOB_STAGE_ORDER,
  FilmJobStage,
  LabStatus,
  OrderStatus,
  UserRole,
} from '@filmlab/contracts';
import { signTestJwt } from '@filmlab/auth';
import { createCommonValidationPipe } from '@filmlab/common';
import { InMemoryEventBus } from '@filmlab/messaging';
import { createProfileAppModule } from '../../apps/profile/src/app.module';
import { createLabAppModule } from '../../apps/lab/src/app.module';
import { createOrderAppModule } from '../../apps/order/src/app.module';
import { createWorkflowAppModule } from '../../apps/workflow/src/app.module';
import { createGatewayAppModule } from '../../apps/api-gateway/src/app.module';
import { HttpLabClient } from '../../apps/order/src/infrastructure/order.repository';
import { HttpWorkflowLabClient } from '../../apps/workflow/src/infrastructure/workflow.repository';
import { OrderService } from '../../apps/order/src/application/order.service';
import { WorkflowService } from '../../apps/workflow/src/application/workflow.service';

describe('Phase 1 Full Microservices E2E Lifecycle & Security Negative Tests', () => {
  const JWT_SECRET = 'filmlab-test-supabase-jwt-secret-min-32-chars';
  const INTERNAL_SECRET = 'filmlab-test-internal-hmac-secret-32-chars';

  let profileApp: INestApplication;
  let labApp: INestApplication;
  let orderApp: INestApplication;
  let workflowApp: INestApplication;
  let gatewayApp: INestApplication;
  let sharedBus: InMemoryEventBus;

  const customer1 = {
    userId: randomUUID(),
    email: 'customer1@filmlab.vn',
    fullName: 'Nguyen Minh Anh',
    role: UserRole.CUSTOMER,
  };
  const customer2 = {
    userId: randomUUID(),
    email: 'customer2@filmlab.vn',
    fullName: 'Tran Quoc Bao',
    role: UserRole.CUSTOMER,
  };
  const labOwnerA = {
    userId: randomUUID(),
    email: 'owner.saigon@filmlab.vn',
    fullName: 'Le Hoang Nam',
    role: UserRole.LAB_OWNER,
  };
  const staffA = {
    userId: randomUUID(),
    email: 'staff.saigon@filmlab.vn',
    fullName: 'Pham Thu Ha',
    role: UserRole.STAFF,
  };
  const labOwnerB = {
    userId: randomUUID(),
    email: 'owner.hanoi@filmlab.vn',
    fullName: 'Vu Duc Tuan',
    role: UserRole.LAB_OWNER,
  };
  const admin = {
    userId: randomUUID(),
    email: 'admin@filmlab.vn',
    fullName: 'FilmLab Admin',
    role: UserRole.ADMIN,
  };

  let customer1Token: string;
  let customer2Token: string;
  let labOwnerAToken: string;
  let staffAToken: string;
  let labOwnerBToken: string;
  let adminToken: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.PERSISTENCE_MODE = 'memory';
    process.env.MESSAGING_MODE = 'memory';
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    process.env.INTERNAL_SERVICE_SECRET = INTERNAL_SECRET;

    sharedBus = new InMemoryEventBus();

    // 1. Boot Profile Service on ephemeral port
    const profileMod = await Test.createTestingModule({
      imports: [createProfileAppModule({ useMemory: true })],
    }).compile();
    profileApp = profileMod.createNestApplication();
    profileApp.useGlobalPipes(createCommonValidationPipe());
    await profileApp.listen(0);
    const profileUrl = await profileApp.getUrl();

    // 2. Boot Lab Service on ephemeral port
    const labMod = await Test.createTestingModule({
      imports: [createLabAppModule({ useMemory: true })],
    }).compile();
    labApp = labMod.createNestApplication();
    labApp.useGlobalPipes(createCommonValidationPipe());
    await labApp.listen(0);
    const labUrl = await labApp.getUrl();

    // 3. Boot Order Service connected to live Lab Service over HTTP + shared EventBus
    const orderMod = await Test.createTestingModule({
      imports: [
        createOrderAppModule({
          useMemory: true,
          labClient: new HttpLabClient(labUrl, INTERNAL_SECRET),
          eventBus: sharedBus,
        }),
      ],
    }).compile();
    orderApp = orderMod.createNestApplication();
    orderApp.useGlobalPipes(createCommonValidationPipe());
    await orderApp.listen(0);
    const orderUrl = await orderApp.getUrl();

    // 4. Boot Workflow Service connected to live Lab Service over HTTP + shared EventBus
    const workflowMod = await Test.createTestingModule({
      imports: [
        createWorkflowAppModule({
          useMemory: true,
          labClient: new HttpWorkflowLabClient(labUrl, INTERNAL_SECRET),
          eventBus: sharedBus,
        }),
      ],
    }).compile();
    workflowApp = workflowMod.createNestApplication();
    workflowApp.useGlobalPipes(createCommonValidationPipe());
    await workflowApp.listen(0);
    const workflowUrl = await workflowApp.getUrl();

    // 5. Boot API Gateway routing to all 4 independent services over real HTTP
    const gatewayMod = await Test.createTestingModule({
      imports: [
        createGatewayAppModule({
          PROFILE_SERVICE_URL: profileUrl,
          LAB_SERVICE_URL: labUrl,
          ORDER_SERVICE_URL: orderUrl,
          WORKFLOW_SERVICE_URL: workflowUrl,
          SUPABASE_JWT_SECRET: JWT_SECRET,
          INTERNAL_SERVICE_SECRET: INTERNAL_SECRET,
        }),
      ],
    }).compile();
    gatewayApp = gatewayMod.createNestApplication();
    await gatewayApp.init();

    customer1Token = await signTestJwt(customer1, JWT_SECRET);
    customer2Token = await signTestJwt(customer2, JWT_SECRET);
    labOwnerAToken = await signTestJwt(labOwnerA, JWT_SECRET);
    staffAToken = await signTestJwt(staffA, JWT_SECRET);
    labOwnerBToken = await signTestJwt(labOwnerB, JWT_SECRET);
    adminToken = await signTestJwt(admin, JWT_SECRET);
  });

  afterAll(async () => {
    await gatewayApp?.close();
    await workflowApp?.close();
    await orderApp?.close();
    await labApp?.close();
    await profileApp?.close();
  });

  it('verifies aggregated health endpoint across all 4 core microservices via API Gateway', async () => {
    const res = await request(gatewayApp.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks.profile.status).toBe('up');
    expect(res.body.checks.lab.status).toBe('up');
    expect(res.body.checks.order.status).toBe('up');
    expect(res.body.checks.workflow.status).toBe('up');
  });

  it('rejects expired and forged JWT tokens with 401', async () => {
    const expiredToken = await signTestJwt(customer1, JWT_SECRET, '-10s');
    const forgedToken = await signTestJwt(admin, 'wrong-attacker-signing-secret-32chars');

    await request(gatewayApp.getHttpServer())
      .get('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);

    await request(gatewayApp.getHttpServer())
      .get('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${forgedToken}`)
      .expect(401);
  });

  it('enforces profile default CUSTOMER role, blocks self-elevation, blocks BOLA & BFLA', async () => {
    const meRes = await request(gatewayApp.getHttpServer())
      .get('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(meRes.body.role).toBe(UserRole.CUSTOMER);

    // Negative: Customer tries to elevate own role via mass assignment
    await request(gatewayApp.getHttpServer())
      .put('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ fullName: 'Hacker', role: UserRole.ADMIN })
      .expect(400);

    // Negative: Customer calls Admin role API
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/admin/users/${customer2.userId}/role`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ role: UserRole.ADMIN })
      .expect(403);

    // Provision customer2 and check BOLA
    await request(gatewayApp.getHttpServer())
      .get('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${customer2Token}`)
      .expect(200);

    await request(gatewayApp.getHttpServer())
      .get(`/api/v1/profiles/${customer2.userId}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(403);

    // Admin CAN change customer2 role
    const promoted = await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/admin/users/${customer2.userId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: UserRole.EXPERT, reason: 'Verified film educator' })
      .expect(200);
    expect(promoted.body.role).toBe(UserRole.EXPERT);
  });

  it('runs complete E2E flow: Lab approval -> 2-roll order -> price snapshot -> confirm -> 2 jobs -> 8 stages -> order COMPLETED + security negative checks', async () => {
    // 1. Lab Owner A registers Saigon Analog Lab (starts PENDING_APPROVAL)
    const labARes = await request(gatewayApp.getHttpServer())
      .post('/api/v1/labs')
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({
        name: 'Saigon Silver Darkroom',
        description: 'Chuyên tráng C-41, B&W và scan Frontier/Noritsu',
        city: 'Ho Chi Minh City',
        district: 'District 1',
        address: '42 Nguyen Thi Minh Khai, District 1',
        supportedFormats: ['35mm', '120'],
        supportedProcesses: ['C-41', 'B&W', 'ECN-2'],
        avgTurnaroundHours: 24,
        supportsPickup: true,
      })
      .expect(201);
    const labAId = labARes.body.id as string;
    expect(labARes.body.status).toBe(LabStatus.PENDING_APPROVAL);

    // Lab Owner B registers Hanoi Film House
    const labBRes = await request(gatewayApp.getHttpServer())
      .post('/api/v1/labs')
      .set('Authorization', `Bearer ${labOwnerBToken}`)
      .send({
        name: 'Hanoi Film House',
        city: 'Hanoi',
        address: '18 Hang Bac, Hoan Kiem',
        supportedFormats: ['35mm'],
        supportedProcesses: ['C-41'],
        avgTurnaroundHours: 36,
      })
      .expect(201);
    const labBId = labBRes.body.id as string;

    // Public discovery MUST NOT expose unapproved labs
    const publicBefore = await request(gatewayApp.getHttpServer()).get('/api/v1/labs').expect(200);
    expect(publicBefore.body.data.length).toBe(0);

    // Negative: Customer cannot approve a lab
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/admin/labs/${labAId}/approve`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ status: LabStatus.APPROVED })
      .expect(403);

    // 2. Admin approves Lab A and Lab B
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/admin/labs/${labAId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: LabStatus.APPROVED })
      .expect(200);
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/admin/labs/${labBId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: LabStatus.APPROVED })
      .expect(200);

    // Public discovery filters by format 120 & city
    const publicFiltered = await request(gatewayApp.getHttpServer())
      .get('/api/v1/labs?filmFormat=120&city=Ho%20Chi%20Minh')
      .expect(200);
    expect(publicFiltered.body.data.length).toBe(1);
    expect(publicFiltered.body.data[0].id).toBe(labAId);

    // 3. Lab Owner A creates two services & assigns Staff A
    const svc1Res = await request(gatewayApp.getHttpServer())
      .post(`/api/v1/labs/${labAId}/services`)
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({
        name: '35mm C-41 Dev + Frontier Standard Scan',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'STANDARD',
        priceVnd: 75000,
        turnaroundHours: 24,
      })
      .expect(201);
    const svc1Id = svc1Res.body.id as string;

    const svc2Res = await request(gatewayApp.getHttpServer())
      .post(`/api/v1/labs/${labAId}/services`)
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({
        name: '120 B&W Hand Dev + Noritsu High-Res Scan',
        filmFormat: '120',
        processType: 'B&W',
        scanResolution: 'HIGH_RES',
        priceVnd: 110000,
        turnaroundHours: 48,
      })
      .expect(201);
    const svc2Id = svc2Res.body.id as string;

    await request(gatewayApp.getHttpServer())
      .post(`/api/v1/labs/${labAId}/staff`)
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({ userId: staffA.userId })
      .expect(201);

    // 4. Negative: Customer attempts client-side price tampering -> 400 rejected
    await request(gatewayApp.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        labId: labAId,
        deliveryMethod: DeliveryMethod.DROP_OFF,
        totalAmountVnd: 1,
        items: [{ labServiceId: svc1Id, filmStock: 'Kodak Gold 200' }],
      })
      .expect(400);

    // 5. Customer 1 places a 2-roll order with Idempotency-Key
    const idempKey = `order-${randomUUID()}`;
    const orderRes = await request(gatewayApp.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .set('Idempotency-Key', idempKey)
      .send({
        labId: labAId,
        deliveryMethod: DeliveryMethod.DROP_OFF,
        notes: 'Push +1 stop on Roll 2 please',
        items: [
          { labServiceId: svc1Id, filmStock: 'Kodak Portra 400', quantity: 1 },
          { labServiceId: svc2Id, filmStock: 'Ilford HP5 Plus 400', quantity: 1 },
        ],
      })
      .expect(201);

    const orderId = orderRes.body.id as string;
    expect(orderRes.body.status).toBe(OrderStatus.PENDING);
    expect(orderRes.body.totalAmountVnd).toBe(185000);
    expect(orderRes.body.items).toHaveLength(2);
    expect(orderRes.body.items[0].unitPriceVnd).toBe(75000);
    expect(orderRes.body.items[1].unitPriceVnd).toBe(110000);

    // Idempotency retry returns identical order
    const retryRes = await request(gatewayApp.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .set('Idempotency-Key', idempKey)
      .send({
        labId: labAId,
        deliveryMethod: DeliveryMethod.DROP_OFF,
        items: [
          { labServiceId: svc1Id, filmStock: 'Kodak Portra 400', quantity: 1 },
          { labServiceId: svc2Id, filmStock: 'Ilford HP5 Plus 400', quantity: 1 },
        ],
      })
      .expect(201);
    expect(retryRes.body.id).toBe(orderId);

    // Lab updates svc1 price AFTER order creation -> historical snapshot must stay 75,000 VND
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/labs/${labAId}/services/${svc1Id}`)
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({ priceVnd: 99000 })
      .expect(200);

    const orderAfterPriceChange = await request(gatewayApp.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(orderAfterPriceChange.body.totalAmountVnd).toBe(185000);
    expect(orderAfterPriceChange.body.items[0].unitPriceVnd).toBe(75000);

    // 6. Negative Security: Customer 2 cannot view Customer 1's order (BOLA)
    await request(gatewayApp.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customer2Token}`)
      .expect(403);

    // 7. Negative Security: Lab B Owner cannot read Lab A orders or confirm Lab A order (Cross-Tenant)
    await request(gatewayApp.getHttpServer())
      .get(`/api/v1/lab/orders?labId=${labAId}`)
      .set('Authorization', `Bearer ${labOwnerBToken}`)
      .expect(403);

    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${labOwnerBToken}`)
      .send({ reason: 'Malicious cross-tenant confirm' })
      .expect(403);

    // 8. Lab A Owner confirms order -> publishes order.confirmed.v1 -> Workflow creates 2 film_jobs
    const confirmRes = await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({ reason: 'Ready to receive rolls' })
      .expect(200);
    expect(confirmRes.body.status).toBe(OrderStatus.CONFIRMED);

    // Negative: Duplicate confirmation rejected with 409 Conflict
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${labOwnerAToken}`)
      .send({})
      .expect(409);

    // Verify 2 film_jobs were created by Workflow Service
    const jobsRes = await request(gatewayApp.getHttpServer())
      .get(`/api/v1/workflows/orders/${orderId}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(jobsRes.body).toHaveLength(2);
    expect(jobsRes.body[0].stage).toBe(FilmJobStage.WAITING_FOR_FILM);
    expect(jobsRes.body[1].stage).toBe(FilmJobStage.WAITING_FOR_FILM);

    // Negative: Replaying duplicate order.confirmed.v1 event is idempotently ignored
    const confirmedEvent = sharedBus.publishedEvents.find(
      (e) => e.eventType === DOMAIN_EVENTS.ORDER_CONFIRMED && e.aggregateId === orderId,
    );
    expect(confirmedEvent).toBeDefined();
    const workflowService = workflowApp.get(WorkflowService);
    const replayResult = await workflowService.handleOrderConfirmedEvent(confirmedEvent as never);
    expect(replayResult.duplicate).toBe(true);
    expect(replayResult.createdCount).toBe(0);

    const [job1, job2] = jobsRes.body as Array<{ id: string }>;

    // Negative Security: Lab B Owner cannot update Lab A film job
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/workflows/jobs/${job1.id}/stage`)
      .set('Authorization', `Bearer ${labOwnerBToken}`)
      .send({ stage: FilmJobStage.RECEIVED })
      .expect(403);

    // Negative: Customer cannot update film job stage
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/workflows/jobs/${job1.id}/stage`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ stage: FilmJobStage.RECEIVED })
      .expect(403);

    // Negative: Illegal stage skip (WAITING_FOR_FILM -> SCANNING) rejected with 409
    await request(gatewayApp.getHttpServer())
      .patch(`/api/v1/workflows/jobs/${job1.id}/stage`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({ stage: FilmJobStage.SCANNING })
      .expect(409);

    // 9. Staff A progresses Job 1 completely through all stages
    for (const nextStage of FILM_JOB_STAGE_ORDER.slice(1)) {
      const stepRes = await request(gatewayApp.getHttpServer())
        .patch(`/api/v1/workflows/jobs/${job1.id}/stage`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ stage: nextStage, note: `Roll 1 -> ${nextStage}` })
        .expect(200);
      expect(stepRes.body.stage).toBe(nextStage);
    }

    // Order must STILL be CONFIRMED because Job 2 is not yet completed
    const orderMidRes = await request(gatewayApp.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(orderMidRes.body.status).toBe(OrderStatus.CONFIRMED);

    // 10. Staff A progresses Job 2 through all stages -> triggers workflow.completed.v1
    for (const nextStage of FILM_JOB_STAGE_ORDER.slice(1)) {
      await request(gatewayApp.getHttpServer())
        .patch(`/api/v1/workflows/jobs/${job2.id}/stage`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ stage: nextStage, note: `Roll 2 -> ${nextStage}` })
        .expect(200);
    }

    // 11. Verify Order automatically transitioned to COMPLETED!
    const orderFinalRes = await request(gatewayApp.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(orderFinalRes.body.status).toBe(OrderStatus.COMPLETED);
    expect(orderFinalRes.body.completedAt).toBeTruthy();

    // Verify Job 1 full 8-entry timeline history
    const historyRes = await request(gatewayApp.getHttpServer())
      .get(`/api/v1/workflows/jobs/${job1.id}/history`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(historyRes.body.history).toHaveLength(8);

    // Negative: Duplicate workflow.completed.v1 replay is idempotently ignored
    const completedEvent = sharedBus.publishedEvents.find(
      (e) => e.eventType === DOMAIN_EVENTS.WORKFLOW_COMPLETED && e.aggregateId === orderId,
    );
    expect(completedEvent).toBeDefined();
    const orderService = orderApp.get(OrderService);
    const dupComplete = await orderService.handleWorkflowCompletedEvent(completedEvent as never);
    expect(dupComplete.duplicate).toBe(true);
  });
});
