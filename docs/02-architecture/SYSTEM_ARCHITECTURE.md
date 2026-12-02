# SYSTEM ARCHITECTURE — FILMLAB ENTERPRISE AI PLATFORM

**Version:** 2.0
**Status:** Active Blueprint (All 13 Microservices + API Gateway + Apache Kafka 4.4.0 KRaft Verified Live)
**Architecture Style:** Domain-Driven Design (DDD), Microservices (13 Business Services + 1 API Gateway), Schema-per-Service PostgreSQL, Event-Driven Outbox/Inbox via Apache Kafka KRaft.

---

## 1. High-Level System Context (C4 Level 1)

```mermaid
flowchart LR
    Customer["Customer / Film Photographer"]
    LabUser["Film Lab Owner & Staff"]
    Expert["Photography Expert (Phase 2)"]
    Courier["Delivery Partner (Phase 2)"]
    Admin["Platform Admin"]

    subgraph FilmLab["FilmLab Enterprise AI Platform"]
        Web["React Web Portal (Vite + TS + VI/EN + Themes)"]
        Mobile["Flutter Mobile App (Phase 2 Planned)"]
        Gateway["API Gateway (:3000)"]
        Services["13 Independent NestJS Microservices (:3001-:3013)"]
    end

    SupabaseAuth["Supabase Auth (JWT / OAuth2)"]
    SupabaseStorage["Supabase Storage (Private Scans)"]
    Postgres["Supabase / Local PostgreSQL + pgvector (13 Schemas)"]
    Kafka["Apache Kafka 4.4.0 KRaft (7 Domain Topics + .dlq)"]
    AIProvider["Gemini API (Default) / Extractive Fallback"]

    Customer --> Web
    LabUser --> Web
    Expert --> Web
    Courier --> Mobile
    Admin --> Web
    Customer --> Mobile

    Web --> Gateway
    Mobile --> Gateway
    Web --> SupabaseAuth
    Gateway --> SupabaseAuth
    Gateway --> Services
    Services --> Postgres
    Services --> Kafka
    Services --> SupabaseStorage
    Services --> AIProvider
```

---

## 2. Official 13 Business Microservices + 1 API Gateway

> **Governance Rule:** API Gateway (`3000`) is the edge routing/policy tier and is **NOT** counted as a 14th business microservice.

### Phase 1 — Core Business Services (Implemented First)

| ID | Service App | Port | PostgreSQL Schema | Primary Responsibility | Implementation State |
|---|---|---:|---|---|---|
| 00 | `api-gateway` | `3000` | None (stateless) | Routing, JWT edge validation, rate limiting, Helmet/CORS, unified Swagger `/docs`, request ID & correlation ID | Phase 1 (In Progress) |
| 01 | `profile` | `3001` | `profiles` | User profile metadata, role management, Supabase Auth user sync | Phase 1 (In Progress) |
| 02 | `lab` | `3002` | `labs` | Film Labs, staff membership, service catalog, pricing, Admin approval | Phase 1 (In Progress) |
| 03 | `order` | `3003` | `orders` | Multi-roll service orders, server-side price snapshot, order state machine, Outbox/Inbox | Phase 1 (In Progress) |
| 04 | `workflow` | `3004` | `workflows` | Per-roll `film_jobs`, 8-stage state machine, job history, Outbox/Inbox | Phase 1 (In Progress) |

### Phase 2 — Extended Business Services (Planned Expansion Order)

| ID | Service App | Port | PostgreSQL Schema | Primary Responsibility | Implementation State |
|---|---|---:|---|---|---|
| 05 | `media` | `3005` | `media` | Private scan upload, signed URLs, thumbnails, Digital Film Archive & albums | Phase 2 (Planned) |
| 12 | `notification` | `3012` | `notifications` | Multi-channel in-app/email event notifications | Phase 2 (Planned) |
| 10 | `review` | `3010` | `reviews` | Verified Lab, service, and seller ratings & reviews | Phase 2 (Planned) |
| 07 | `logistics` | `3007` | `logistics` | Pickup & return film roll delivery tracking | Phase 2 (Planned) |
| 06 | `payment` | `3006` | `payments` | Payment intents, fees, refunds, reconciliation, webhook verification | Phase 2 (Planned) |
| 08 | `marketplace` | `3008` | `marketplace` | Film camera/lens/roll/accessory listings, buy/sell/exchange | Phase 2 (Planned) |
| 09 | `community` | `3009` | `community` | Articles, tutorials, Q&A, workshops, photowalks, knowledge ingestion source | Phase 2 (Planned) |
| 11 | `ai` | `3011` | `ai` | 5 AI modules: RAG Assistant, Recommendation, Semantic Search, Knowledge Graph, Scan CV | Phase 2 (Planned) |
| 13 | `platform-operations` | `3013` | `platform_operations` | Admin analytics, moderation queues, disputes, audit logs, platform health | Phase 2 (Planned) |

---

## 3. Core Communication Architecture (Phase 1)

```mermaid
sequenceDiagram
    participant C as Customer (Web/Postman)
    participant GW as API Gateway (:3000)
    participant O as Order Service (:3003)
    participant L as Lab Service (:3002)
    participant K as Apache Kafka KRaft (:29092)
    participant W as Workflow Service (:3004)
    participant S as Lab Staff / Owner

    C->>GW: POST /api/v1/orders (JWT + items[])
    GW->>O: Forward with verified identity + x-correlation-id
    O->>L: Sync REST POST /internal/labs/:labId/services/validate
    L-->>O: Approved lab + authoritative prices & service names
    O->>O: Compute total (integer VND), save order + items + snapshot + outbox(order.created.v1)
    O-->>C: 201 Created (status: PENDING)

    S->>GW: PATCH /api/v1/orders/:id/confirm
    GW->>O: Forward + tenant verify
    O->>O: Tx: status PENDING->CONFIRMED + order_history + outbox(order.confirmed.v1)
    O-->>S: 200 OK
    O->>K: Outbox Relay publishes order.confirmed.v1 (key=orderId, acks=-1)

    K->>W: Deliver to consumer group filmlab.workflow.cg
    W->>W: Inbox dedup (eventId) + create 1 film_job per order_item (WAITING_FOR_FILM)
    W->>K: Manual offset commit after DB commit

    loop For each film roll (8 stages)
        S->>GW: PATCH /api/v1/workflows/jobs/:jobId/stage
        GW->>W: Forward + lab membership verify
        W->>W: Validate transition + save job_history + outbox(workflow.stage-changed.v1)
    end

    W->>W: All jobs for orderId == COMPLETED -> outbox(workflow.completed.v1)
    W->>K: Publish workflow.completed.v1 (key=orderId)
    K->>O: Deliver to consumer group filmlab.order.cg
    O->>O: Inbox dedup + Tx: CONFIRMED->COMPLETED + order_history
    O->>K: Manual offset commit after DB commit
```

---

## 4. State Machines (Enforced in Domain Layer)

### Order Lifecycle (Phase 1)
```mermaid
stateDiagram-v2
    [*] --> PENDING : Order Created
    PENDING --> CONFIRMED : Lab Owner/Staff Confirms
    PENDING --> REJECTED : Lab Owner/Staff Rejects
    PENDING --> CANCELLED : Customer/Lab Cancels
    CONFIRMED --> COMPLETED : All Film Jobs Completed (workflow.completed.v1)
    REJECTED --> [*]
    CANCELLED --> [*]
    COMPLETED --> [*]
```

### Film Processing Job Lifecycle (Per Roll)
```mermaid
stateDiagram-v2
    [*] --> WAITING_FOR_FILM : order.confirmed.v1
    WAITING_FOR_FILM --> RECEIVED
    RECEIVED --> DEVELOPING
    DEVELOPING --> WASHING
    WASHING --> DRYING
    DRYING --> SCANNING
    SCANNING --> QC
    QC --> COMPLETED : Pass QC
    COMPLETED --> [*]
```

---

## 5. Security Trust Boundaries

```mermaid
flowchart TB
    subgraph Untrusted["Untrusted Zone (Internet / Browser / Mobile)"]
        Client["React Web / Flutter / Postman"]
    end

    subgraph Edge["DMZ / Edge Trust Boundary"]
        GW["API Gateway (:3000)\nHelmet, Strict CORS, Rate Limit, JWT Verify"]
    end

    subgraph InternalNet["Internal Service Network (Docker Private Bridge)"]
        S1["Profile (:3001)"]
        S2["Lab (:3002)"]
        S3["Order (:3003)"]
        S4["Workflow (:3004)"]
        S5["Phase 2 Services (:3005-:3013)"]
    end

    subgraph DataTier["Restricted Data & Streaming Tier (Not Publicly Exposed)"]
        DB["PostgreSQL (Schema Isolation + Least Privilege Roles)"]
        MQ["Apache Kafka KRaft (Internal Listener kafka:29092 Only)"]
    end

    Client -- "HTTPS / Bearer JWT" --> GW
    GW -- "Verified Identity + Internal HMAC Token + Correlation ID" --> InternalNet
    InternalNet -- "Parameterized Prisma / pg Queries" --> DB
    InternalNet -- "Partitioned Topics + Idempotent Producer (acks=-1)" --> MQ
```

---

## 6. Clean Internal Microservice Architecture

Every business service under `backend/apps/<service>/src/` follows a lightweight layered structure:
- `domain/`: Entities, value objects, state machines, domain rules, repository ports (zero NestJS/Prisma coupling where practical).
- `application/`: Use-case services orchestrating domain logic, authorization checks, and outbox recording.
- `infrastructure/`: Prisma / `pg.Pool` adapters, PostgreSQL repositories, HMAC HTTP clients to peer services, Kafka adapters.
- `presentation/`: NestJS controllers, validated DTOs (`class-validator`), Swagger decorators, RBAC guards.
- `events/`: Outbox relay & `@filmlab/messaging` Apache Kafka consumers with Inbox idempotency (`processed_events`) & `.dlq` fallback.
- `configuration/`: Service-specific Zod env schema.
