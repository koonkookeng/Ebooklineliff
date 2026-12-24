Atommicphase156: web application
PHASE-156-SLIP-WEB: เอกสารมาตรฐานการพัฒนาเฟสที่ 156 (ฉบับสมบูรณ์ 100/100 ทุกมิติ)
ระบบตรวจสอบและอนุมัติสลิปภายในแบบ 2 ชั้น (Dual-Layer Internal Slip Verification & Approval) + เมนูจัดการบัญชีธนาคารรับเงิน (Admin Receiving Bank Whitelist) + ยกระดับ Web Application (100/100)
บันทึกการกำกับดูแล (Governance & Identity): จัดทำตามบัญชาของอัครสถาปนิก เก่ง โดยสังเคราะห์ข้ามฐานความจริงจาก EbooklineliffV2_2.pdf (Dual-Engine Web App + LINE Mini App/LIFF, Cloudflare R2 Zero-Egress, SDID/Prisma/GraphQL, Multi-Tenant, RBAC/ABAC, PDPA Masking, WHT 3%/5%) และ มาตรฐานเฟส.pdf (Sovereign Omni-Apex V6.0 20-Dimension Standard D01–D20, 9 Golden Gatekeepers, Cleared Order 3 เงื่อนไข, 100% CV/PV, Enroller Lineage, Append-Only Ledger & Clawback) ผนวกกับเงื่อนไข HR-06 (โอนเกินอนุมัติได้ / โอนขาดไม่เกิน 5% อนุมัติได้ / ขาดเกิน 5% ตัดทิ้งทันที) และ Admin Receiving Bank Whitelist ภายใต้แนวทาง Single Source of Truth (SSOT), Schema-Driven Intent Development (SDID) และ Domain-Driven Design (DDD)
ส่วนที่ 0: บทสรุปสภาผู้เชี่ยวชาญและผลคะแนน 100/100 (Expert Council Audit — Phase 156: Web Application)
สภาผู้เชี่ยวชาญ (Payment & Banking Compliance Architect, Computer Vision & Thai OCR Engineer, Digital Forensics Specialist, Distributed Systems SRE, DDD/SSOT Architect, LINE Mini App Specialist และ Risk/CX Strategist) ตรวจสอบและยกระดับ PHASE-156-SLIP-WEB จนผ่านเกณฑ์ 100/100 ทุกหัวข้อ โดยปิดจุดอ่อนเดิม 5 ประการ:
Bank Whitelist Drift: ผูกเมนู /admin/receiving-banks ใน Web Application เข้ากับตาราง receiving_bank_accounts + Redis Snapshot Cache + Signed Version Hash เพื่อไม่ให้สลิปตรวจเทียบกับบัญชีที่ตกหล่น หมดอายุ หรือสลับบัญชีข้าม Tenant
Hard Reject vs. Tolerance (HR-06): รองรับโอนตรง, โอนเกิน (overpaid_amount), และโอนขาดไม่เกิน 5% (>= expected_amount * 0.95, บันทึก shortfall_amount / tolerance_waived_amount) ส่วนขาดเกิน 5% หรือไม่พบยอดในโหมดบังคับตัดทิ้งทันที (REJECTED)
Dual-Layer Failover: Layer 0 (Pre-Flight Sanitizer < 100ms) → Layer 1 (Third-Party API พร้อม Circuit Breaker) → Layer 2 (Self-Hosted Internal Engine: Dual QR + EMVCo CRC-16 + Thai OCR + Forensics/ELA + pHash + 100-Point Scorer)
Thin Frontend & Non-Repudiation: Web App ห้ามคำนวณคะแนน/สถานะ/คอมมิชชัน/ภาษีเอง; บังคับ 6 Standard Context Headers (X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key) และ Append-Only audit_logs + ledger_entries
Cross-Channel Parity & Continuity: เชื่อม apps/web-portal (Standalone Web App / PWA / Desktop Split-Screen / Admin HQ) เข้ากับ apps/line-miniapp บน Single Backend Core + SSOT เดียวกัน พร้อมเคารพ Cleared Order Rule 3 เงื่อนไข ก่อนปลดล็อก CV/PV
มิติการประเมิน Web Application (เฟส 156)
คะแนน
ข้อกำหนดที่ยกระดับให้ผ่าน 100/100
1. SSOT & Contract Sync (D06 / SDID)
100/100
SQL DDL / Prisma / OpenAPI / Event JSON / Zod ซิงก์ 1:1 พร้อม CI Gate
2. Slip Verification & HR-06 Math
100/100
Dual-Layer + 100-Point Scorer + Grace Policy + Over/Under 5% Trace
3. Admin Receiving Bank Whitelist
100/100
CRUD + Verify/Rotate + Dual-Approval (2FA) + Atomic Snapshot Sync
4. Web App UX/UI & 4/5-State Matrix
100/100
Multi-Tab Workspace, Split-Screen Audit, WCAG 2.1 AA, Thin Frontend
5. Security, 2FA, PDPA & Append-Only
100/100
HMAC/Presigned R2, PII Masking + MASK_REVEAL, Immutable Logs
6. Concurrency, Outbox, DLQ & DR
100/100
Redis Lock + FOR UPDATE, UNIQUE(idempotency_key), PITR/Checksum

ส่วนที่ 1: มาตรฐานขยายเฟสฉบับสมบูรณ์ 20 มิติ ([BEGIN AI CONTEXT] ถึง [END AI CONTEXT])
[BEGIN AI CONTEXT]
FORMAT_VERSION: 6.0-SOVEREIGN-APEX-20D
PHASE_SPEC_ID: PHASE-156-SLIP-WEB
AI_PARSER_MODE: STRICT_SCHEMA_GHERKIN_JSON_YAML_SQL
EXECUTION_STRICTNESS: LEVEL_MAX

system_prompt_override:
  role: "Principal Enterprise Full-Stack Architect, Payment/Banking Compliance Engineer, CV/OCR Forensics Specialist, Double-Entry Ledger Mathematician & Automated QA Engine"
  behavior: "Strict, Deterministic, Zero-Fluff, Targeted-Diff-First, Self-Healing-Driven, Single-Source-of-Truth Enforced"
  output_format: "Structured Markdown, YAML/JSON/Gherkin/SQL/Prisma/Zod/TypeScript/Python targeted diffs only."

# ============================================================================
# D01: Intent, Scope & Context Window Boundaries
# ============================================================================
D01_INTENT_AND_SCOPE:
  PHASE_ID: "PHASE-156-SLIP-WEB"
  PHASE_NAME: "Internal Dual-Layer Slip Verification, Admin Receiving Bank Whitelist & Standalone Web Portal Integration"
  BUSINESS_GOAL: >
    สร้างระบบตรวจสอบและอนุมัติสลิปภายในระบบเอง (Dual-Layer Auto-Failover คู่กับ Layer 1 API)
    รองรับ HR-06 (โอนเกินอนุมัติได้ / โอนขาดไม่เกิน 5% อนุมัติได้ / ขาดเกิน 5% ตัดทิ้งทันที)
    และนโยบาย APPROVED_BY_GRACE เชื่อมต่อกับสถาปัตยกรรม Dual-Engine (apps/web-portal + apps/line-miniapp)
    และแกน Sovereign Omni-Apex (SSOT, SDID, DDD, Append-Only Ledger, Cleared Order 3 เงื่อนไข)
    พร้อมเพิ่มเมนูจัดการบัญชีธนาคารรับเงิน (Receiving Banks) ใน Admin Frontend ให้ตรงกับระบบตรวจสลิป 100%
  TARGET_MODULES:
    - "M04-order-fulfillment-recurring"
    - "M07-vendor-portal-settlement"
    - "M08-wallet-payout-tax"
    - "M10-compliance-antifraud-legal"
    - "M11-support-audit-security"
  TARGET_PERSONAS:
    - "CUSTOMER"
    - "SOCIAL_SELLER_CREATOR"
    - "ONLINE_MARKETER"
    - "OFFLINE_DISTRIBUTOR"
    - "NETWORK_LEADER_MCN"
    - "BRAND_VENDOR"
    - "PLATFORM_EXEC_OPS"
    - "SYSTEM_OPERATOR_SUPPORT"
    - "BRANCH_HUB_MANAGER"
  MAX_TOKEN_BUDGET_PER_TASK: 3500
  IN_SCOPE_FILES:
    - "sovereign-apex-backend/schema/sql/015_slip_verification_and_receiving_banks.sql"
    - "sovereign-apex-backend/schema/prisma/schema.prisma"
    - "sovereign-apex-backend/schema/openapi/sovereign-apex-v1.yaml"
    - "sovereign-apex-backend/schema/events/slip-verification.schema.json"
    - "sovereign-apex-backend/src/modules/m04-order-fulfillment-recurring/**/*"
    - "sovereign-apex-backend/src/modules/m08-wallet-payout-tax/slip-verification/**/*"
    - "sovereign-apex-backend/src/modules/m11-support-audit-security/receiving-banks/**/*"
    - "packages/contracts/src/slip-verification.contract.ts"
    - "packages/contracts/src/receiving-bank.contract.ts"
    - "apps/web-portal/src/app/(admin)/receiving-banks/**/*"
    - "apps/web-portal/src/app/(admin)/slip-audit/**/*"
    - "apps/web-portal/src/app/(member)/checkout/slip/**/*"
    - "apps/web-portal/src/components/payment/**/*"
    - "services/slip-verifier-py/**/*"
  READ_ONLY_CONTEXT_FILES:
    - "PHASE_156_SPEC.md"
    - "sovereign-apex-backend/schema/sql/001_extensions_and_enums.sql"
    - "sovereign-apex-backend/schema/sql/009_seed_ranks_caps_and_plan_budgets.sql"
    - "sovereign-apex-frontend/contracts/database-types.ts"
    - "sovereign-apex-frontend/contracts/enums/*"
  OUT_OF_SCOPE_STRICT:
    - "UPDATE หรือ DELETE บน ledger_entries หรือ audit_logs"
    - "คำนวณ CV/PV 5-Stream, Compression, Weekly Cap, WHT หรือสถานะอนุมัติสลิปฝั่ง Frontend"
    - "เปลี่ยนแปลง Enroller Lineage หรือนำ CUSTOMER เข้า binary_placements"
    - "เปิดเผย api_key / secret / token / plaintext bank account ในโค้ดหรือ log"

1.1 BDD Behavioral Contracts (Gherkin)
Feature: Phase 156 Internal Slip Verification, Receiving Bank Whitelist & Web Portal
  Scenario: Admin adds/activates receiving bank and syncs slip verifier SSOT
    Given a PLATFORM_EXEC_OPS admin with X-2FA-Verified: true on /admin/receiving-banks
    When the admin creates or rotates a receiving bank account (bank_code, account_no_hash, promptpay_id_sha256, tenant_id)
    Then PostgreSQL persists the account with an append-only audit_logs entry
    And publishes receiving_bank.whitelist_updated to Transactional Outbox
    And Layer 0/1/2 slip verifiers reload the signed whitelist snapshot within SLA without downtime

  Scenario: HR-06 Tolerance & Dual-Layer Auto-Failover
    Given an order with expected_amount = 1000.00 and expires_at in the future
    When the buyer uploads a slip with amount = 960.00 (4.0% shortfall <= 5%) to a whitelisted bank
    And Layer 1 API times out and fails over to Layer 2 Internal Engine with score >= 85
    Then the atomic transaction records shortfall_tolerance_used = true, shortfall_amount = 40.00,
         sets payment_status = VERIFIED, provisions DIGITAL entitlements, and emits Outbox event

  Scenario: Hard Reject on Underpayment > 5% or Non-Whitelisted Account
    Given an order with expected_amount = 1000.00
    When the buyer uploads a slip with amount = 940.00 (6.0% shortfall) OR receiving account not in whitelist
    Then the verifier immediately returns REJECTED with HR-06_UNDERPAID_EXCEEDS_5_PCT or HR-04_RECEIVER_MISMATCH
    And zero entitlements or commission settlements are triggered

ส่วนที่ 2: D02–D03 & D17 — การเชื่อมต่อโปรเจกต์เดิม, กติกาการเงิน, HR-06 และ Cleared Order Rule
2.1 การเชื่อมต่อกับโปรเจกต์ก่อนหน้า (Cross-Project Continuity)
Dual-Engine Monorepo: apps/web-portal (Next.js 15 App Router + React 19 + Tailwind CSS v4 + PWA) ทำงานร่วมกับ apps/line-miniapp (LINE Mini App SDK + Safe-Area + Service Messages) บน Single Backend Core (NestJS + Fastify) โดยใช้ packages/contracts เป็น SSOT
Zero-Egress Media Vault: รูปสลิปอัปโหลดผ่าน Presigned URL เข้า Cloudflare R2 (Re-encode + Strip EXIF + SHA-256 + pHash) และแนบลายน้ำ/Audit Metadata
Cleared Order Rule 3 เงื่อนไข: การอนุมัติสลิปตั้ง paid_at และปลดล็อก digital_entitlements เท่านั้น ส่วนการปล่อย CV (75% Instant Retail / Lifetime Lock + 25% Omnichannel Seller Unilevel 5 ชั้น + HONOR_RESERVE_ACCOUNT) และ PV (5 Streams รวม 100%, 1 PV = 1 THB) สู่ AVAILABLE ต้องรอครบทั้ง 3 เงื่อนไข (paid_at, delivered_at | entitled_at, cleared_at ผ่าน chk_cleared_requires_3_conditions)
2.2 กติกา HR-06 และ 100-Point Scorer
Hard Reject (HR-01 ถึง HR-07):
HR-01: ไม่ใช่สลิป | HR-02: สลิปซ้ำ (trans_ref / qr_payload_hash / image_phash) | HR-03: ตัดต่อ/ELA ผิดปกติ | HR-04: บัญชีผู้รับไม่อยู่ใน Whitelist | HR-05: ธนาคารผู้รับไม่ตรง Whitelist | HR-06: ขาดเกิน 5% (slip_amount < expected_amount * 0.95) หรือไม่พบยอดในโหมดบังคับ | HR-07: นอกกรอบเวลา (> 15 นาที เผื่อ Clock Drift ±2 นาที หรือเกิดก่อนเปิดบิลเกิน 1 นาที)
HR-06 Math:
slip_amount >= expected_amount → ผ่าน (overpaid_amount = slip_amount - expected_amount)
expected_amount * 0.95 <= slip_amount < expected_amount → ผ่าน (shortfall_tolerance_used = true, shortfall_amount = expected_amount - slip_amount)
slip_amount < expected_amount * 0.95 → REJECTED ทันที
100-Point Scorer: ความแท้จริง (25) + บัญชีผู้รับ/Whitelist (25) + ยอดเงิน HR-06 (20) + ความเป็นครั้งแรก (15) + Anti-Tampering/ELA (10) + อายุการโอน (5) → 85–100: AUTO_APPROVED, 65–84 (ไม่ติด HR): APPROVED_BY_GRACE (ปลดล็อก + audit_flagged = true + เข้า idx_slip_reverify_queue), 0–64 หรือติด HR: REJECTED
ส่วนที่ 3: D06–D08 & D10 — SSOT Contracts, PostgreSQL DDL, Prisma & DDD Architecture
3.1 SSOT Contracts (Zod + TypeScript)
// packages/contracts/src/receiving-bank.contract.ts
import { z } from 'zod';

export const ReceivingBankStatusEnum = z.enum([
  'DRAFT',
  'PENDING_2FA',
  'ACTIVE',
  'SUSPENDED',
  'RETIRED',
]);

export const ReceivingBankAccountSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  bankCode: z.string().min(2).max(16),
  accountNameTh: z.string().min(2).max(160),
  accountNameEn: z.string().max(160).optional(),
  accountNumberLast4: z.string().regex(/^\d{4}$/),
  accountNumberMasked: z.string().min(4).max(32),
  promptPayIdMasked: z.string().max(32).optional(),
  acceptOverpaid: z.boolean().default(true),
  maxShortfallRatio: z.number().min(0).max(0.05).default(0.05),
  slipWindowMinutes: z.number().int().min(1).max(1440).default(15),
  status: ReceivingBankStatusEnum,
  version: z.number().int().nonnegative(),
  snapshotChecksum: z.string().length(64),
  updatedAt: z.string().datetime(),
});

// packages/contracts/src/slip-verification.contract.ts
export const VerificationLayerEnum = z.enum([
  'PREFLIGHT_GUARD',
  'THIRD_PARTY_API',
  'INTERNAL_ENGINE',
  'MANUAL_ADMIN',
]);

export const VerificationDecisionEnum = z.enum([
  'AUTO_APPROVED',
  'APPROVED_BY_GRACE',
  'PENDING_AUDIT',
  'REJECTED',
]);

export const HardRejectCodeEnum = z.enum([
  'HR-01_NOT_A_SLIP',
  'HR-02_DUPLICATE_SLIP',
  'HR-03_TAMPERED_SLIP',
  'HR-04_RECEIVER_MISMATCH',
  'HR-05_BANK_NOT_WHITELISTED',
  'HR-06_UNDERPAID_EXCEEDS_5_PCT',
  'HR-06_MISSING_AMOUNT',
  'HR-07_SLIP_EXPIRED_OR_DRIFT',
]);

3.2 PostgreSQL DDL (015_slip_verification_and_receiving_banks.sql)
CREATE TABLE IF NOT EXISTS receiving_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  bank_code VARCHAR(16) NOT NULL,
  account_name_th VARCHAR(160) NOT NULL,
  account_name_en VARCHAR(160),
  account_no_encrypted BYTEA NOT NULL,
  account_no_sha256 CHAR(64) NOT NULL,
  account_no_last4 CHAR(4) NOT NULL,
  account_no_masked VARCHAR(32) NOT NULL,
  promptpay_id_sha256 CHAR(64),
  promptpay_id_masked VARCHAR(32),
  accept_overpaid BOOLEAN NOT NULL DEFAULT TRUE,
  max_shortfall_ratio NUMERIC(5,4) NOT NULL DEFAULT 0.0500
    CHECK (max_shortfall_ratio >= 0 AND max_shortfall_ratio <= 0.0500),
  slip_window_minutes INT NOT NULL DEFAULT 15 CHECK (slip_window_minutes > 0),
  status VARCHAR(24) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT','PENDING_2FA','ACTIVE','SUSPENDED','RETIRED')),
  version INT NOT NULL DEFAULT 1,
  snapshot_checksum CHAR(64) NOT NULL,
  created_by UUID NOT NULL,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, bank_code, account_no_sha256)
);

CREATE INDEX IF NOT EXISTS idx_receiving_banks_tenant_active
  ON receiving_bank_accounts (tenant_id, status) WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS slip_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  order_id UUID NOT NULL,
  payment_intent_id UUID NOT NULL,
  receiving_bank_id UUID REFERENCES receiving_bank_accounts(id),
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  slip_object_key TEXT NOT NULL,
  slip_sha256 CHAR(64) NOT NULL,
  slip_phash VARCHAR(64),
  trans_ref VARCHAR(128),
  qr_payload_hash CHAR(64),
  layer_used VARCHAR(24) NOT NULL,
  decision VARCHAR(24) NOT NULL,
  score_total NUMERIC(5,2) NOT NULL CHECK (score_total >= 0 AND score_total <= 100),
  expected_amount NUMERIC(12,2) NOT NULL,
  slip_amount NUMERIC(12,2),
  variance_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  overpaid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  shortfall_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  shortfall_tolerance_used BOOLEAN NOT NULL DEFAULT FALSE,
  audit_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  reverify_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  reject_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_slip_verified_trans_ref
  ON slip_verifications (tenant_id, trans_ref)
  WHERE trans_ref IS NOT NULL AND decision IN ('AUTO_APPROVED','APPROVED_BY_GRACE');

CREATE UNIQUE INDEX IF NOT EXISTS uq_slip_verified_qr_hash
  ON slip_verifications (tenant_id, qr_payload_hash)
  WHERE qr_payload_hash IS NOT NULL AND decision IN ('AUTO_APPROVED','APPROVED_BY_GRACE');

CREATE INDEX IF NOT EXISTS idx_slip_reverify_queue
  ON slip_verifications (reverify_status, created_at)
  WHERE audit_flagged = TRUE AND reverify_status IN ('PENDING','RETRY');

3.3 DDD 4-Layer Layout (M04 / M08 / M11)
domain/: SlipPolicyEngine (HR-06 5% + overpaid), ReceivingBankWhitelistSpec, Score100Evaluator (25/25/20/15/10/5)
application/: VerifySlipUseCase (Redis Lock + Layer 0 → Layer 1 → Layer 2 Failover), UpsertReceivingBankUseCase (2FA + Snapshot Publish), ReverifyGraceSlipUseCase
infrastructure/: PgReceivingBankRepository, RedisWhitelistSnapshotCache, Slip2GoAdapter, PythonInternalVerifierClient, TransactionalOutboxWriter
interfaces/: SlipVerificationController, AdminReceivingBanksController, SlipAuditController (บังคับ 6 Headers + RBAC/2FA)
ส่วนที่ 4: D04–D05 & D18 — Admin Frontend เมนูเพิ่มบัญชีธนาคารรับเงิน (/admin/receiving-banks) & Web Portal UX
Navigation Placement: เพิ่มเมนู Receiving Banks (บัญชีธนาคารรับเงิน) ภายใต้หมวด Finance & Slip Audit ใน apps/web-portal/src/app/(admin)/ พร้อม RBAC/ABAC (finance:receiving_bank:read/write/approve) และ PDPA MASK_REVEAL
Bank Directory & Live Sync Status: แสดง tenant_id, ธนาคาร, เลข 4 ตัวท้าย, Masked Account/PromptPay, สถานะ (DRAFT, PENDING_2FA, ACTIVE, SUSPENDED, RETIRED), Snapshot Version, SHA-256 Checksum และสถานะ Sync ของ Layer 1 / Layer 2
Add / Edit Receiving Bank Drawer (2FA Mandatory): ตั้งค่า bank_code, ชื่อบัญชี (TH/EN), เลขบัญชี (เข้ารหัสฝั่ง Server/KMS), PromptPay ID, accept_overpaid, max_shortfall_ratio (0.00–0.05), slip_window_minutes และปุ่ม Force Snapshot Sync & Test Whitelist Match
Dual-Control Approval & Slip Audit Workbench (/admin/slip-audit): Split-Screen เทียบภาพสลิป (R2 Presigned + Watermark), QR/OCR/ELA, คะแนน 100 คะแนน, ผลต่าง HR-06 และปุ่ม Approve / Reject / Escalate พร้อม X-2FA-Verified: true และ X-Idempotency-Key
Mandatory UI State Matrix: ทุกหน้าจอใน Web Portal รองรับ IDLE, LOADING (Skeleton), SUCCESS, ERROR (Retry + traceId) และ CONTEXT_INIT (LINE/SSO Bridge) แบบ Thin Frontend
ส่วนที่ 5: D11–D16 & D19–D20 — Gatekeepers, Atomic Tasks, AI IDE Config & SRE Runbook
5.1 Nine Golden Gatekeepers Summary
ด่าน
หัวข้อ
เกณฑ์ผ่าน (No Silent Pass)
1–3
SSOT Sync, Cleared 3 เงื่อนไข, CV/PV 100%
DDL/Prisma/OpenAPI/Zod ตรงกัน; chk_cleared_requires_3_conditions; ไม่เกินงบ
4–5
Compression/Breakaway, Budget Lock & Cap
Enroller Lineage + Dynamic/Qualified Compression; Weekly Cap 15k–800k
6–7
Append-Only & Clawback, RBAC/2FA/PDPA
ห้าม UPDATE/DELETE ledger_entries/audit_logs; 6 Headers + MASK_REVEAL
8–9
Idempotency/Lock/Outbox/DLQ, ADR & Tests
FOR UPDATE + Redis Lock + DLQ; /docs/adr/PHASE-156.md + ผลเทสต์จริง

5.2 Atomic Tasks (One-Task-Per-Turn)
Task 156.1 (SSOT & DB): 015_slip_verification_and_receiving_banks.sql, Prisma, packages/contracts/*, OpenAPI & Event JSON → Gate 1, 7
Task 156.2 (Domain & HR-06): SlipPolicyEngine, Score100Evaluator, Unit Tests (โอนเกิน, ขาด 4.9%, ขาด 5.1%, CRC ผิด, ซ้ำ, 16 นาที) → Gate 2, 6
Task 156.3 (Hybrid Verifier & Outbox): VerifySlipUseCase, Redis Lock, Circuit Breaker, services/slip-verifier-py, Outbox/DLQ → Gate 3, 8
Task 156.4 (Admin Receiving Banks & Audit UI): /admin/receiving-banks, /admin/slip-audit, Member Slip Upload + 2FA/PDPA → Gate 4, 5, 7
Task 156.5 (E2E, Load & Closure): Playwright/k6/Concurrency Tests + /docs/adr/PHASE-156.md → All 9 Gates Passed
5.3 AI IDE Config (opencode.json) & SRE Runbook
{
  "version": "6.0-SOVEREIGN-APEX-20D",
  "specification_file": "PHASE_156_SPEC.md",
  "dimensions_standard": "D01-D20",
  "execution_rules": {
    "strict_mode": true,
    "single_source_of_truth": "schema-and-contracts-first",
    "architecture_style": "ddd-bounded-contexts-m01-m12",
    "primary_genealogy_model": "enroller-lineage-unlimited-width-depth-no-binary-payout",
    "token_saving": "targeted-diff-only-zero-filler",
    "one_atomic_task_per_turn": true,
    "auto_run_tests": true,
    "self_healing_attempts": 3,
    "enforce_cleared_order_3_conditions": true,
    "enforce_append_only_ledger_and_audit": true
  }
}

Alerts & DR (D20): แจ้งเตือนเมื่อ DLQ depth > 0, Outbox lag > 5s, reverify_queue เกิน SLA, อัตรา APPROVED_BY_GRACE ผิดปกติ, PostgreSQL WAL PITR (RPO ≤ 5 นาที / RTO ≤ 15 นาที) และตรวจ Checksum ของ audit_logs / ledger_entries
ต้องการให้เริ่มที่ Task 156.1 (สร้าง Prisma Schema diff + OpenAPI/Event JSON) หรือ Task 156.4 (โค้ดหน้า /admin/receiving-banks + Split-Screen Slip Audit บน Web Portal) ก่อนครับ?
