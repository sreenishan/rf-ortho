-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('PENDING_VERIFICATION', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- AlterTable
ALTER TABLE "clinics" ADD COLUMN     "city" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "account_status" "AccountStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "experience_years" INTEGER,
ADD COLUMN     "medical_council" TEXT,
ADD COLUMN     "specialization" TEXT,
ADD COLUMN     "status_changed_at" TIMESTAMP(3),
ADD COLUMN     "status_changed_by" TEXT,
ADD COLUMN     "status_reason" TEXT,
ADD COLUMN     "username" TEXT;

-- CreateTable
CREATE TABLE "platform_admins" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "session_version" INTEGER NOT NULL DEFAULT 0,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_admins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_audit" (
    "id" BIGSERIAL NOT NULL,
    "admin_id" TEXT,
    "action" TEXT NOT NULL,
    "target_id" TEXT,
    "detail" JSONB,
    "ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_admins_username_key" ON "platform_admins"("username");

-- CreateIndex
CREATE INDEX "platform_audit_target_id_created_at_idx" ON "platform_audit"("target_id", "created_at");

-- Usernames: lower-case only, unique among live users (case-insensitive by construction).
ALTER TABLE "users" ADD CONSTRAINT "users_username_lower" CHECK ("username" IS NULL OR "username" = lower("username"));
CREATE UNIQUE INDEX "users_username_live_key" ON "users" ("username") WHERE "username" IS NOT NULL AND "deleted_at" IS NULL;
ALTER TABLE "platform_admins" ADD CONSTRAINT "platform_admins_username_lower" CHECK ("username" = lower("username"));

-- The platform audit trail is append-only, like audit_log.
CREATE TRIGGER platform_audit_no_update BEFORE UPDATE OR DELETE ON "platform_audit"
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

-- Same lockdown as every other table: nothing is reachable through Supabase's Data API.
ALTER TABLE "platform_admins" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_audit" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE "platform_admins", "platform_audit" FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE "platform_admins", "platform_audit" FROM authenticated';
  END IF;
END $$;
