-- 004_security_least_privilege.sql
-- FilmLab Defense-in-Depth PostgreSQL Schema Isolation & Least-Privilege Roles
-- Additive & idempotent migration; compatible with both superuser (local Docker) and
-- non-superuser CREATEROLE admins (Supabase Postgres 17); fails loudly if isolation fails.

DO $$
DECLARE
  s TEXT;
  r TEXT;
  is_super BOOLEAN := (current_setting('is_superuser') = 'on');
  has_elevated BOOLEAN;
  schemas TEXT[] := ARRAY[
    'profiles','labs','orders','workflows',
    'media','payments','logistics','marketplace',
    'community','reviews','ai','notifications','platform_operations'
  ];
BEGIN
  BEGIN
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE WARNING 'Skipped REVOKE CREATE ON SCHEMA public (managed database owner required)';
  END;

  FOREACH s IN ARRAY schemas LOOP
    r := 'svc_' || s || '_role';
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      IF is_super THEN
        EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE', r);
      ELSE
        EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT', r);
      END IF;
    END IF;

    SELECT (rolsuper OR rolcreatedb OR rolcreaterole) INTO has_elevated FROM pg_roles WHERE rolname = r;
    IF COALESCE(has_elevated, TRUE) THEN
      RAISE EXCEPTION 'Security invariant failed: role % must not carry elevated attributes', r;
    END IF;

    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', s);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', s, r);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO %I', s, r);
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO %I', s, r);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', s, r);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO %I', s, r);
  END LOOP;
END $$;
