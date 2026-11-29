-- 003_align_prisma_enums.sql
-- Aligns PostgreSQL native ENUM types with Prisma 7 schema definitions across Core schemas (profiles, labs, orders, workflows).
-- Safe & idempotent on both fresh databases and existing databases.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'profiles' AND t.typname = 'UserRole') THEN
    CREATE TYPE profiles."UserRole" AS ENUM ('CUSTOMER','LAB_OWNER','STAFF','EXPERT','DELIVERY_PARTNER','ADMIN');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'labs' AND t.typname = 'LabStatus') THEN
    CREATE TYPE labs."LabStatus" AS ENUM ('PENDING_APPROVAL','APPROVED','REJECTED','SUSPENDED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'labs' AND t.typname = 'LabStaffRole') THEN
    CREATE TYPE labs."LabStaffRole" AS ENUM ('LAB_OWNER','STAFF');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'orders' AND t.typname = 'OrderStatus') THEN
    CREATE TYPE orders."OrderStatus" AS ENUM ('PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'orders' AND t.typname = 'DeliveryMethod') THEN
    CREATE TYPE orders."DeliveryMethod" AS ENUM ('DROP_OFF','PICKUP');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'workflows' AND t.typname = 'FilmJobStage') THEN
    CREATE TYPE workflows."FilmJobStage" AS ENUM ('WAITING_FOR_FILM','RECEIVED','DEVELOPING','WASHING','DRYING','SCANNING','QC','COMPLETED');
  END IF;
END $$;

ALTER TABLE profiles.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles.profiles ALTER COLUMN role DROP DEFAULT;
ALTER TABLE profiles.profiles ALTER COLUMN role TYPE profiles."UserRole" USING role::text::profiles."UserRole";
ALTER TABLE profiles.profiles ALTER COLUMN role SET DEFAULT 'CUSTOMER'::profiles."UserRole";

ALTER TABLE profiles.role_audit_logs ALTER COLUMN from_role TYPE profiles."UserRole" USING from_role::text::profiles."UserRole";
ALTER TABLE profiles.role_audit_logs ALTER COLUMN to_role TYPE profiles."UserRole" USING to_role::text::profiles."UserRole";

ALTER TABLE labs.labs DROP CONSTRAINT IF EXISTS labs_status_check;
ALTER TABLE labs.labs ALTER COLUMN status DROP DEFAULT;
ALTER TABLE labs.labs ALTER COLUMN status TYPE labs."LabStatus" USING status::text::labs."LabStatus";
ALTER TABLE labs.labs ALTER COLUMN status SET DEFAULT 'PENDING_APPROVAL'::labs."LabStatus";

ALTER TABLE labs.lab_staff DROP CONSTRAINT IF EXISTS lab_staff_staff_role_check;
ALTER TABLE labs.lab_staff ALTER COLUMN staff_role DROP DEFAULT;
ALTER TABLE labs.lab_staff ALTER COLUMN staff_role TYPE labs."LabStaffRole" USING staff_role::text::labs."LabStaffRole";
ALTER TABLE labs.lab_staff ALTER COLUMN staff_role SET DEFAULT 'STAFF'::labs."LabStaffRole";

ALTER TABLE orders.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders.orders ALTER COLUMN status DROP DEFAULT;
ALTER TABLE orders.orders ALTER COLUMN status TYPE orders."OrderStatus" USING status::text::orders."OrderStatus";
ALTER TABLE orders.orders ALTER COLUMN status SET DEFAULT 'PENDING'::orders."OrderStatus";

ALTER TABLE orders.orders DROP CONSTRAINT IF EXISTS orders_delivery_method_check;
ALTER TABLE orders.orders ALTER COLUMN delivery_method DROP DEFAULT;
ALTER TABLE orders.orders ALTER COLUMN delivery_method TYPE orders."DeliveryMethod" USING delivery_method::text::orders."DeliveryMethod";
ALTER TABLE orders.orders ALTER COLUMN delivery_method SET DEFAULT 'DROP_OFF'::orders."DeliveryMethod";

ALTER TABLE orders.order_history ALTER COLUMN from_status TYPE orders."OrderStatus" USING from_status::text::orders."OrderStatus";
ALTER TABLE orders.order_history ALTER COLUMN to_status TYPE orders."OrderStatus" USING to_status::text::orders."OrderStatus";

ALTER TABLE workflows.film_jobs DROP CONSTRAINT IF EXISTS film_jobs_stage_check;
ALTER TABLE workflows.film_jobs ALTER COLUMN stage DROP DEFAULT;
ALTER TABLE workflows.film_jobs ALTER COLUMN stage TYPE workflows."FilmJobStage" USING stage::text::workflows."FilmJobStage";
ALTER TABLE workflows.film_jobs ALTER COLUMN stage SET DEFAULT 'WAITING_FOR_FILM'::workflows."FilmJobStage";

ALTER TABLE workflows.job_history ALTER COLUMN from_stage TYPE workflows."FilmJobStage" USING from_stage::text::workflows."FilmJobStage";
ALTER TABLE workflows.job_history ALTER COLUMN to_stage TYPE workflows."FilmJobStage" USING to_stage::text::workflows."FilmJobStage";
