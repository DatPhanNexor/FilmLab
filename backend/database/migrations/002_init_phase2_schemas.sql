-- FilmLab Phase 2 Extended PostgreSQL Schemas & Core Tables (Services 05-13)
-- Runs cleanly after 001_init_core_schemas.sql

CREATE TABLE IF NOT EXISTS media.albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT,
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media.scan_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  job_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  lab_id UUID NOT NULL,
  album_id UUID REFERENCES media.albums(id) ON DELETE SET NULL,
  file_name VARCHAR(200) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  file_size_bytes INT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 52428800),
  film_stock VARCHAR(100),
  camera VARCHAR(120),
  lens VARCHAR(120),
  shooting_date VARCHAR(30),
  process_type VARCHAR(40),
  scan_spec VARCHAR(120),
  ai_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  lab_id UUID NOT NULL,
  amount_vnd INT NOT NULL CHECK (amount_vnd > 0),
  platform_fee_vnd INT NOT NULL CHECK (platform_fee_vnd >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'VND',
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  provider VARCHAR(40) NOT NULL DEFAULT 'SANDBOX',
  provider_ref VARCHAR(120) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logistics.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  lab_id UUID NOT NULL,
  courier_id UUID,
  pickup_address VARCHAR(300) NOT NULL,
  delivery_address VARCHAR(300) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'REQUESTED',
  tracking_code VARCHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace.listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  listing_type VARCHAR(20) NOT NULL DEFAULT 'SALE',
  price_vnd INT NOT NULL CHECK (price_vnd >= 0),
  condition VARCHAR(30) NOT NULL,
  description TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  report_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL,
  title VARCHAR(220) NOT NULL,
  category VARCHAR(40) NOT NULL,
  content TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_MODERATION',
  kb_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type VARCHAR(20) NOT NULL,
  target_id UUID NOT NULL,
  order_id UUID,
  reviewer_id UUID NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  reply TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai.knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id VARCHAR(120) NOT NULL,
  source_title VARCHAR(220) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'TUTORIAL',
  version INT NOT NULL DEFAULT 1,
  chunk_text TEXT NOT NULL,
  embedding_vec DOUBLE PRECISION[] NOT NULL DEFAULT '{}',
  embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai.kg_entities (
  id VARCHAR(80) PRIMARY KEY,
  entity_type VARCHAR(40) NOT NULL,
  name VARCHAR(160) NOT NULL,
  attributes JSONB NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS ai.kg_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_entity_id VARCHAR(80) NOT NULL REFERENCES ai.kg_entities(id) ON DELETE CASCADE,
  relation_type VARCHAR(60) NOT NULL,
  target_entity_id VARCHAR(80) NOT NULL REFERENCES ai.kg_entities(id) ON DELETE CASCADE,
  UNIQUE (source_entity_id, relation_type, target_entity_id)
);

CREATE TABLE IF NOT EXISTS notifications.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications.processed_events (
  event_id UUID PRIMARY KEY,
  event_type VARCHAR(100) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_operations.disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID,
  listing_id UUID,
  reporter_id UUID NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
  resolution TEXT,
  resolved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_customer ON media.scan_assets(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments.payments(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logistics_order ON logistics.shipments(order_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_active ON marketplace.listings(status, category);
CREATE INDEX IF NOT EXISTS idx_community_status ON community.articles(status, kb_approved);
CREATE INDEX IF NOT EXISTS idx_reviews_target ON reviews.reviews(target_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications.notifications(user_id, created_at DESC);
