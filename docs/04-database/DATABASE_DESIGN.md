# DATABASE DESIGN & ERD — FILMLAB

**Engine:** PostgreSQL 16 + `pgvector` (Supabase PostgreSQL / Local Docker)
**ORM & Driver:** Prisma `7.10.1` + `@prisma/adapter-pg` + `pg` (`8.23.1`)
**Isolation Pattern:** Logical Database-per-Service via 13 dedicated PostgreSQL schemas (`profiles`, `labs`, `orders`, `workflows`, `media`, `payments`, `logistics`, `marketplace`, `community`, `reviews`, `ai`, `notifications`, `platform_operations`).
**Strict Ownership Rule:** Zero cross-schema foreign keys and zero direct cross-service SQL queries.

---

## 1. Phase 1 Core Entity-Relationship Diagram (Implemented)

```mermaid
erDiagram
    PROFILES_PROFILES {
        uuid id PK
        varchar email UK
        varchar full_name
        varchar phone
        varchar city
        varchar locale
        varchar theme_pref
        enum role
        boolean is_active
        timestamptz created_at
    }

    PROFILES_ROLE_AUDIT_LOGS {
        uuid id PK
        uuid target_id
        uuid actor_id
        enum from_role
        enum to_role
        varchar reason
        timestamptz created_at
    }

    LABS_LABS {
        uuid id PK
        uuid owner_id
        varchar name
        varchar slug UK
        varchar city
        varchar address
        text_arr supported_formats
        text_arr supported_processes
        int avg_turnaround_hours
        boolean supports_pickup
        decimal rating_avg
        enum status
        timestamptz approved_at
    }

    LABS_LAB_SERVICES {
        uuid id PK
        uuid lab_id FK
        varchar name
        varchar film_format
        varchar process_type
        varchar scan_resolution
        varchar print_option
        int price_vnd
        int turnaround_hours
        boolean is_active
    }

    LABS_LAB_STAFF {
        uuid id PK
        uuid lab_id FK
        uuid user_id
        enum staff_role
        boolean is_active
    }

    ORDERS_ORDERS {
        uuid id PK
        varchar order_code UK
        uuid customer_id
        uuid lab_id
        varchar lab_name_snapshot
        enum status
        enum delivery_method
        varchar pickup_address
        int total_amount_vnd
        varchar currency
        varchar idempotency_key UK
        timestamptz confirmed_at
        timestamptz completed_at
    }

    ORDERS_ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid lab_service_id
        varchar service_name_snapshot
        int unit_price_vnd
        varchar film_stock
        varchar film_format
        varchar process_type
        varchar scan_resolution
    }

    ORDERS_ORDER_HISTORY {
        uuid id PK
        uuid order_id FK
        enum from_status
        enum to_status
        uuid actor_id
        varchar actor_role
        varchar reason
    }

    WORKFLOWS_FILM_JOBS {
        uuid id PK
        uuid order_id
        varchar order_code
        uuid order_item_id UK
        uuid customer_id
        uuid lab_id
        varchar service_name_snapshot
        varchar film_stock
        enum stage
        uuid assigned_staff_id
        timestamptz completed_at
    }

    WORKFLOWS_JOB_HISTORY {
        uuid id PK
        uuid job_id FK
        enum from_stage
        enum to_stage
        uuid actor_id
        varchar actor_role
        varchar note
    }

    LABS_LABS ||--o{ LABS_LAB_SERVICES : offers
    LABS_LABS ||--o{ LABS_LAB_STAFF : employs
    ORDERS_ORDERS ||--o{ ORDERS_ORDER_ITEMS : contains
    ORDERS_ORDERS ||--o{ ORDERS_ORDER_HISTORY : tracks
    WORKFLOWS_FILM_JOBS ||--o{ WORKFLOWS_JOB_HISTORY : logs
```

---

## 2. Outbox & Inbox Reliability Tables
Both `orders` and `workflows` schemas contain:
- `outbox_events(id, event_type, aggregate_id, correlation_id, payload JSONB, published_at, retry_count, last_error, created_at)`
- `processed_events(event_id PK, event_type, processed_at)`

---

## 3. Indexing & Migration Governance
- **Composite indexes:** `labs(status, city)`, `lab_services(lab_id, is_active)`, `orders(customer_id, created_at DESC)`, `orders(lab_id, status, created_at DESC)`, `film_jobs(order_id)`, `film_jobs(lab_id, stage)`.
- **Full-Text Search:** GIN index `idx_labs_fts` on `to_tsvector('simple', name || city || description)` avoiding unnecessary Elasticsearch infrastructure.
- **Monetary Precision:** All prices (`price_vnd`, `unit_price_vnd`, `total_amount_vnd`) stored as integer VND minor units with `CHECK (> 0)` constraints.
- **Official Migration Mechanism:** Versioned SQL migrations under `backend/database/migrations/` (starting with `001_init_core_schemas.sql`), never edited once applied; Prisma schemas in `backend/prisma/<schema>/schema.prisma` stay strictly synchronized for typed client generation.

---

## 4. Backup, Restore & Multi-Tenant Isolation
- **Least-Privilege Roles:** Production deployments assign separate PostgreSQL roles per schema (`role_profile`, `role_lab`, `role_order`, `role_workflow`) with `GRANT USAGE, SELECT, INSERT, UPDATE, DELETE` restricted solely to each service's own schema.
- **RLS Caveat:** Prisma connects over direct PostgreSQL pooling and does **not** automatically evaluate per-user Supabase RLS JWT policies; therefore, every microservice enforces tenant & ownership checks independently in its application layer.
- **Backup:** Daily `pg_dump --format=custom` (or Supabase PITR) with quarterly restore drills.
