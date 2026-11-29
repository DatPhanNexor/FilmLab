-- 005_service_runtime_users.sql
-- FilmLab Defense-in-Depth PostgreSQL Least-Privilege Service Runtime Accounts
-- Creates 13 non-superuser LOGIN roles (`svc_<schema>`) bound strictly to their own schema.
-- Compatible with local Docker superuser and managed non-superuser CREATEROLE admins.
-- Fails loudly if any service role creation, privilege invariant, or cross-schema revocation fails.

CREATE TABLE IF NOT EXISTS payments.webhook_events (
  event_id VARCHAR(128) PRIMARY KEY,
  provider VARCHAR(40) NOT NULL DEFAULT 'SANDBOX',
  provider_ref VARCHAR(120) NOT NULL,
  outcome VARCHAR(20) NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
DECLARE
  s TEXT;
  other_s TEXT;
  role_nologin TEXT;
  role_login TEXT;
  is_super BOOLEAN := (current_setting('is_superuser') = 'on');
  has_elevated BOOLEAN;
  runtime_pw TEXT := NULLIF(current_setting('filmlab.service_password', true), '');
  schemas TEXT[] := ARRAY[
    'profiles','labs','orders','workflows',
    'media','payments','logistics','marketplace',
    'community','reviews','ai','notifications','platform_operations'
  ];
BEGIN
  IF runtime_pw IS NULL THEN
    runtime_pw := 'filmlab_local_dev';
    RAISE WARNING 'filmlab.service_password not provided; using local dev runtime password fallback';
  END IF;

  BEGIN
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    GRANT USAGE ON SCHEMA public TO PUBLIC;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE WARNING 'Skipped public schema privilege adjustment (managed database owner required)';
  END;

  FOREACH s IN ARRAY schemas LOOP
    role_nologin := 'svc_' || s || '_role';
    role_login := 'svc_' || s;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_nologin) THEN
      IF is_super THEN
        EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE', role_nologin);
      ELSE
        EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT', role_nologin);
      END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_login) THEN
      IF is_super THEN
        EXECUTE format('CREATE ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', role_login, runtime_pw);
      ELSE
        EXECUTE format('CREATE ROLE %I LOGIN INHERIT PASSWORD %L', role_login, runtime_pw);
      END IF;
    ELSE
      IF is_super THEN
        EXECUTE format('ALTER ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', role_login, runtime_pw);
      ELSE
        EXECUTE format('ALTER ROLE %I LOGIN INHERIT PASSWORD %L', role_login, runtime_pw);
      END IF;
    END IF;

    SELECT (rolsuper OR rolcreatedb OR rolcreaterole) INTO has_elevated FROM pg_roles WHERE rolname = role_login;
    IF COALESCE(has_elevated, TRUE) THEN
      RAISE EXCEPTION 'Security invariant failed: login role % must not carry elevated attributes', role_login;
    END IF;

    EXECUTE format('ALTER ROLE %I SET search_path TO %I, public', role_login, s);
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', s);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', s, role_nologin);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO %I', s, role_nologin);
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO %I', s, role_nologin);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', s, role_nologin);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO %I', s, role_nologin);
    EXECUTE format('GRANT %I TO %I', role_nologin, role_login);
    EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', role_login);
  END LOOP;

  -- Explicitly deny cross-schema access between all 13 service runtime roles.
  FOREACH s IN ARRAY schemas LOOP
    role_nologin := 'svc_' || s || '_role';
    role_login := 'svc_' || s;
    FOREACH other_s IN ARRAY schemas LOOP
      IF other_s <> s THEN
        EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %I', other_s, role_login);
        EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %I', other_s, role_nologin);
        EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM %I', other_s, role_login);
        EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM %I', other_s, role_nologin);
      END IF;
    END LOOP;
  END LOOP;
END $$;
