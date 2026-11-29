-- 006_supabase_cloud_least_privilege.sql
-- FilmLab V7 Non-Destructive Additive Cloud Compatibility & Schema Lock Migration
-- Review and approve explicitly before running against remote Supabase PostgreSQL.

-- 1. Ensure pgcrypto and pgvector extensions exist when running on managed PostgreSQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Track embedding model and dimension metadata cleanly so local 64d vectors and
--    live 768d Gemini vectors are never silently mixed during cosine retrieval.
ALTER TABLE ai.knowledge_chunks
  ADD COLUMN IF NOT EXISTS embedding_model VARCHAR(100) NOT NULL DEFAULT 'local-hashed-64d-cosine';

ALTER TABLE ai.knowledge_chunks
  ADD COLUMN IF NOT EXISTS embedding_dim INT NOT NULL DEFAULT 64;

-- 3. Optional Supabase Storage provider metadata column (additive, non-null default)
ALTER TABLE media.scan_assets
  ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(40) NOT NULL DEFAULT 'local-signed-staging';

-- 4. Lock down all 13 business schemas from PUBLIC without swallowing privilege failures
DO $$
DECLARE
  s TEXT;
  schemas TEXT[] := ARRAY[
    'profiles','labs','orders','workflows',
    'media','payments','logistics','marketplace',
    'community','reviews','ai','notifications','platform_operations'
  ];
BEGIN
  FOREACH s IN ARRAY schemas LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', s);
  END LOOP;
END $$;
