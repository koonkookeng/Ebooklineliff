-- SSOT Phase 153 §4 (Task 153.01) — PostgreSQL partial/unique indexes that
-- Prisma's schema language cannot express. Apply AFTER `prisma db push`:
--   psql "$DATABASE_URL" -f packages/db/prisma/phase153-slip-indexes.sql
-- Idempotent (IF NOT EXISTS) and safe to re-run.
--
-- Table names are Prisma defaults (PascalCase, quoted) because the schema does
-- not use @@map. The service layer also enforces these rules inside its
-- transaction; these indexes are the concurrency backstop.

-- HR-02: a transRef can be consumed by at most one APPROVED slip.
CREATE UNIQUE INDEX IF NOT EXISTS uq_slip_approved_trans_ref
  ON "SlipVerificationLog" ("transRef")
  WHERE "transRef" IS NOT NULL
    AND "decision" IN ('AUTO_APPROVED', 'APPROVED_BY_GRACE');

-- §4: silent background re-verification queue scan.
CREATE INDEX IF NOT EXISTS idx_slip_reverify_queue
  ON "SlipVerificationLog" ("reverifyStatus", "createdAt")
  WHERE "auditFlagged" = TRUE
    AND "reverifyStatus" IN ('PENDING', 'RETRY');

-- One tenant cannot register the same bank account twice.
CREATE UNIQUE INDEX IF NOT EXISTS uq_receiving_bank_tenant_hash
  ON "ReceivingBankAccount" ("tenantId", "accountNumberHash");

-- Exactly one primary receiving account per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS uq_receiving_bank_primary
  ON "ReceivingBankAccount" ("tenantId")
  WHERE "isPrimary" = TRUE;
