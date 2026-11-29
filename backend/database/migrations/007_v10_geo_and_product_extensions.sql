-- 007_v10_geo_and_product_extensions.sql
-- FilmLab V10 Additive Geospatial Discovery & Product Extensions (Idempotent)
-- Uses validated WGS84 coordinates + B-tree index + Haversine calculation in LabService
-- (compatible with both local pgvector/pgvector:pg16 and managed Supabase PostgreSQL without requiring PostGIS).

-- 1. Lab geospatial & directory-type columns
ALTER TABLE labs.labs
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS directory_type VARCHAR(30) NOT NULL DEFAULT 'PARTNER',
  ADD COLUMN IF NOT EXISTS source_url VARCHAR(500),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_labs_lat_lng ON labs.labs (latitude, longitude);

-- Populate city-center demo coordinates strictly on existing synthetic [Demo] lab records when missing.
-- Never fabricates real-world business listings.
UPDATE labs.labs
SET latitude = 10.7829, longitude = 106.7009, directory_type = 'PARTNER'
WHERE slug IN ('saigon-silver-darkroom', 'saigon-silver-darkroom-demo') AND latitude IS NULL;

UPDATE labs.labs
SET latitude = 21.0339, longitude = 105.8520, directory_type = 'PARTNER'
WHERE slug IN ('hanoi-analog-house', 'hanoi-analog-house-demo') AND latitude IS NULL;

UPDATE labs.labs
SET latitude = 16.0678, longitude = 108.2208, directory_type = 'PARTNER'
WHERE slug IN ('danang-coastal-film-lab', 'danang-coastal-film-lab-demo') AND latitude IS NULL;

-- 2. Community workshop / photowalk registrations
CREATE TABLE IF NOT EXISTS community.event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES community.articles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (article_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_event_regs_user
  ON community.event_registrations(user_id, created_at DESC);

-- 3. Marketplace sandbox purchase / exchange offers
CREATE TABLE IF NOT EXISTS marketplace.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES marketplace.listings(id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL,
  seller_id UUID NOT NULL,
  offer_type VARCHAR(20) NOT NULL DEFAULT 'PURCHASE',
  offer_price_vnd INT NOT NULL CHECK (offer_price_vnd >= 0),
  note VARCHAR(500),
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_SANDBOX',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_tx_buyer
  ON marketplace.transactions(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_tx_seller
  ON marketplace.transactions(seller_id, created_at DESC);

-- 4. Review reporting and owner reply metadata
ALTER TABLE reviews.reviews
  ADD COLUMN IF NOT EXISTS report_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS replied_by UUID,
  ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;

-- 5. Least-privilege grants for service runtime roles (schema-isolated)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_labs_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA labs TO svc_labs_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_community_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA community TO svc_community_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_marketplace_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA marketplace TO svc_marketplace_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_reviews_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA reviews TO svc_reviews_role;
  END IF;
END $$;
