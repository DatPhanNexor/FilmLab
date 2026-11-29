-- FilmLab Core & Platform PostgreSQL Schema Bootstrap
-- Executed once on fresh PostgreSQL instance (Docker entrypoint or Supabase SQL editor)
-- Enforces strict logical schema-per-service isolation across all 13 business services.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Phase 1 Core Business Schemas
CREATE SCHEMA IF NOT EXISTS profiles;
CREATE SCHEMA IF NOT EXISTS labs;
CREATE SCHEMA IF NOT EXISTS orders;
CREATE SCHEMA IF NOT EXISTS workflows;

-- Phase 2 Extended Business Schemas
CREATE SCHEMA IF NOT EXISTS media;
CREATE SCHEMA IF NOT EXISTS payments;
CREATE SCHEMA IF NOT EXISTS logistics;
CREATE SCHEMA IF NOT EXISTS marketplace;
CREATE SCHEMA IF NOT EXISTS community;
CREATE SCHEMA IF NOT EXISTS reviews;
CREATE SCHEMA IF NOT EXISTS ai;
CREATE SCHEMA IF NOT EXISTS notifications;
CREATE SCHEMA IF NOT EXISTS platform_operations;

-- Phase 1 Core Tables (aligned with Prisma 7 schemas)
CREATE TABLE IF NOT EXISTS profiles.profiles (
  id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  avatar_url VARCHAR(500),
  city VARCHAR(100),
  locale VARCHAR(10) NOT NULL DEFAULT 'vi',
  theme_pref VARCHAR(16) NOT NULL DEFAULT 'system',
  role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER','LAB_OWNER','STAFF','EXPERT','DELIVERY_PARTNER','ADMIN')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles.role_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_id UUID NOT NULL,
  actor_id UUID NOT NULL,
  from_role VARCHAR(32) NOT NULL,
  to_role VARCHAR(32) NOT NULL,
  reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS labs.labs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  name VARCHAR(180) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  description TEXT,
  city VARCHAR(100) NOT NULL,
  district VARCHAR(100),
  address VARCHAR(300) NOT NULL,
  phone VARCHAR(30),
  email VARCHAR(255),
  supported_formats TEXT[] NOT NULL DEFAULT '{}',
  supported_processes TEXT[] NOT NULL DEFAULT '{}',
  avg_turnaround_hours INT NOT NULL DEFAULT 48 CHECK (avg_turnaround_hours > 0),
  supports_pickup BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  review_count INT NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL','APPROVED','REJECTED','SUSPENDED')),
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  rejection_reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS labs.lab_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id UUID NOT NULL REFERENCES labs.labs(id) ON DELETE CASCADE,
  name VARCHAR(180) NOT NULL,
  description TEXT,
  film_format VARCHAR(20) NOT NULL,
  process_type VARCHAR(30) NOT NULL,
  scan_resolution VARCHAR(40) NOT NULL DEFAULT 'STANDARD',
  print_option VARCHAR(40) NOT NULL DEFAULT 'NONE',
  price_vnd INT NOT NULL CHECK (price_vnd > 0),
  turnaround_hours INT NOT NULL DEFAULT 48 CHECK (turnaround_hours > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS labs.lab_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id UUID NOT NULL REFERENCES labs.labs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  staff_role VARCHAR(32) NOT NULL DEFAULT 'STAFF' CHECK (staff_role IN ('LAB_OWNER','STAFF')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lab_id, user_id)
);

CREATE TABLE IF NOT EXISTS orders.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code VARCHAR(32) NOT NULL UNIQUE,
  customer_id UUID NOT NULL,
  lab_id UUID NOT NULL,
  lab_name_snapshot VARCHAR(180) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED')),
  delivery_method VARCHAR(20) NOT NULL DEFAULT 'DROP_OFF' CHECK (delivery_method IN ('DROP_OFF','PICKUP')),
  pickup_address VARCHAR(300),
  notes TEXT,
  total_amount_vnd INT NOT NULL CHECK (total_amount_vnd >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'VND',
  idempotency_key VARCHAR(128) UNIQUE,
  confirmed_by UUID,
  confirmed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders.orders(id) ON DELETE CASCADE,
  lab_service_id UUID NOT NULL,
  service_name_snapshot VARCHAR(180) NOT NULL,
  unit_price_vnd INT NOT NULL CHECK (unit_price_vnd > 0),
  film_stock VARCHAR(100) NOT NULL,
  film_format VARCHAR(20) NOT NULL,
  process_type VARCHAR(30) NOT NULL,
  scan_resolution VARCHAR(40) NOT NULL,
  print_option VARCHAR(40) NOT NULL DEFAULT 'NONE',
  roll_label VARCHAR(100),
  notes VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders.order_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders.orders(id) ON DELETE CASCADE,
  from_status VARCHAR(32),
  to_status VARCHAR(32) NOT NULL,
  actor_id UUID NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders.outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(100) NOT NULL,
  aggregate_id UUID NOT NULL,
  correlation_id VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  published_at TIMESTAMPTZ,
  retry_count INT NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders.processed_events (
  event_id UUID PRIMARY KEY,
  event_type VARCHAR(100) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflows.film_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  order_code VARCHAR(32) NOT NULL,
  order_item_id UUID NOT NULL UNIQUE,
  customer_id UUID NOT NULL,
  lab_id UUID NOT NULL,
  service_name_snapshot VARCHAR(180) NOT NULL,
  film_stock VARCHAR(100) NOT NULL,
  film_format VARCHAR(20) NOT NULL,
  process_type VARCHAR(30) NOT NULL,
  scan_resolution VARCHAR(40) NOT NULL,
  stage VARCHAR(32) NOT NULL DEFAULT 'WAITING_FOR_FILM' CHECK (stage IN ('WAITING_FOR_FILM','RECEIVED','DEVELOPING','WASHING','DRYING','SCANNING','QC','COMPLETED')),
  assigned_staff_id UUID,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflows.job_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES workflows.film_jobs(id) ON DELETE CASCADE,
  from_stage VARCHAR(32),
  to_stage VARCHAR(32) NOT NULL,
  actor_id UUID NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  note VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflows.outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(100) NOT NULL,
  aggregate_id UUID NOT NULL,
  correlation_id VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  published_at TIMESTAMPTZ,
  retry_count INT NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflows.processed_events (
  event_id UUID PRIMARY KEY,
  event_type VARCHAR(100) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for core query performance & PostgreSQL FTS
CREATE INDEX IF NOT EXISTS idx_labs_status_city ON labs.labs(status, city);
CREATE INDEX IF NOT EXISTS idx_labs_fts ON labs.labs USING GIN (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(city,'') || ' ' || coalesce(description,'')));
CREATE INDEX IF NOT EXISTS idx_lab_services_lab_active ON labs.lab_services(lab_id, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_customer_created ON orders.orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_lab_status ON orders.orders(lab_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_film_jobs_order ON workflows.film_jobs(order_id);
CREATE INDEX IF NOT EXISTS idx_film_jobs_lab_stage ON workflows.film_jobs(lab_id, stage);
