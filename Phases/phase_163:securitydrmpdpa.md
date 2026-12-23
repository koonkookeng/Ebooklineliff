# **Atomic Phase 163: Security, DRM, Anti-Sharing, PDPA & Immutable Audit**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 163: Security, DRM, PDPA & Audit**

> ต่อจาก Phase 162 โดยใช้ modules และ contracts เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → 159 Commerce → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → **163 Security/DRM/PDPA** → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-163-SEC
* **PHASE_NAME:** Security, DRM, Anti-Sharing, PDPA & Immutable Audit
* **BUSINESS_GOAL:** ทำให้แพลตฟอร์มป้องกันเนื้อหาและข้อมูลส่วนบุคคลได้ตามมาตรฐาน:
  1. Granular RBAC + ABAC + field-level masking
  2. Immutable, append-only audit trail ที่ตรวจการแก้ไขได้
  3. Forensic watermark + canvas shuffling + device binding กันการแชร์บัญชี
  4. PDPA consent / retention / data subject request
  5. CSP, secret hygiene, KYC approval
* **SUCCESS_METRICS:**
  * OWASP Top 10 critical/high = 0 ใน pentest ล่าสุด
  * Audit chain verify ผ่าน 100% (tamper → detect)
  * MASK_REVEAL ทุกครั้งถูกบันทึก audit
  * Device limit เกิน → บล็อกพร้อมแจ้งเตือน
  * Consent ก่อนเก็บข้อมูลที่ไม่จำเป็น 100%
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/middleware.ts
apps/frontend/lib/security/**
apps/frontend/components/admin/**
apps/frontend/components/kyc/**
apps/frontend/app/(admin)/dashboard/audit-logs/**
apps/frontend/app/(admin)/admin/kyc-queue/**
apps/frontend/app/(admin)/admin/users/**
apps/frontend/app/(admin)/super-admin/tenants/**
apps/frontend/app/(liff)/consent/**
apps/frontend/app/(liff)/profile/kyc/**
apps/backend/src/modules/security/**
apps/backend/src/modules/security-matrix/**
apps/backend/src/modules/permission/**
apps/backend/src/modules/pii/**
apps/backend/src/modules/pdpa/**
apps/backend/src/modules/audit-log/**
apps/backend/src/modules/drm/**
apps/backend/src/modules/watermark/**
apps/backend/src/modules/offline-license/**
apps/backend/src/modules/kyc/**
apps/backend/src/modules/identity/**
apps/backend/src/modules/line-compliance/**
packages/shared/src/schemas/security-csp.schema.ts
packages/shared/src/schemas/pdpa-compliance.schema.ts
packages/shared/src/schemas/pdpa-scope.schema.ts
packages/shared/src/schemas/permission-contract.ts
packages/shared/src/schemas/permission-matrix.schema.ts
packages/shared/src/schemas/drm-contract.ts
packages/shared/src/schemas/watermark-contract.ts
scripts/test-phase163-contracts.ts              # ใหม่
docs/adr/ADR-163-security-drm-pdpa.md            # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_162:liveclassroom.md
docs/adr/ADR-119-device-binding.md
docs/adr/ADR-129-line-pdpa-compliance.md
docs/adr/ADR-118-immutable-audit.md
docs/admin-role-matrix.md
apps/backend/src/modules/entitlement/**
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration (ถ้าต้องเพิ่ม field ต้องทำ process แยก)
* เปลี่ยน business logic การเงิน/คอร์ส
* commit secret, private key, หรือข้อมูลส่วนบุคคลจริง
* ปิด audit หรือ bypass permission เพื่อความสะดวก

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Protect content and personal data

  Scenario: Masked data needs permission
    Given an admin views a user's phone number
    When the admin lacks MASK_REVEAL
    Then the value is masked
    And an attempt to reveal is denied and audited

  Scenario: Audit log is tamper-evident
    Given an audit entry was recorded
    When someone edits the stored entry
    Then the chain verification fails
    And the tampering is reported

  Scenario: Device limit
    Given a user is already reading on the maximum devices
    When another device opens the same book
    Then the new device is blocked with a clear message
    And the attempt is logged

  Scenario: Consent before non-essential tracking
    Given a new user
    When analytics would collect a non-essential signal
    Then no signal is sent before consent
    And the choice is stored and revocable

  Scenario: KYC approval
    Given a creator submitted ID and bank documents
    When a reviewer approves after checking OCR matches
    Then the creator is VERIFIED
    And the decision and reviewer are audited
```

---

## **2. UX/UI Design System**

| Token | Admin Web | LINE Mini App |
|---|---|---|
| PII | masked by default, reveal button | แสดงเท่าที่จำเป็น |
| KYC | queue + side-by-side docs | upload + status |
| Consent | settings page | consent screen |
| Audit | filterable table + verify | ไม่แสดง |

**State machine:** `INIT` → `IDLE` → `LOADING` → `SUCCESS` | `ERROR` (permission denied แยกจาก network error)

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `permission-contract.ts`, `permission-matrix.schema.ts`
* `pdpa-compliance.schema.ts`, `pdpa-scope.schema.ts`
* `security-csp.schema.ts`, `security-dr.schema.ts`
* `drm-contract.ts`, `watermark-contract.ts`
* `admin-user.schema.ts`, `kyc-contract.ts`

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/permission-contract.ts`:
```ts
export const PermissionActionEnum = z.enum([
  'READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'EXPORT', 'MASK_REVEAL',
]);
export const PermissionScopeEnum = z.enum(['GLOBAL', 'TENANT', 'DEPT']);
export const PermissionRuleSchema = z.object({
  module: z.string().min(1),
  actions: z.array(PermissionActionEnum).min(1),
  scope: PermissionScopeEnum,
});
export const MaskRevealRequestSchema = z.object({
  module: z.string().min(1),
  subjectId: z.string().min(1),
  reason: z.string().min(10),
});
export type PermissionRule = z.infer<typeof PermissionRuleSchema>;
```

**กฎ SSOT:** permission ตัดสินที่ server เท่านั้น; client guard เป็นเพียง UX

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema
* Audit ใช้ append-only store เดิม (hash chain)
* PII เข้ารหัสและมี blind index ตาม ADR-153
* Consent/DSR ใช้ตารางเดิม

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `security` | IN_SCOPE | CSP, rate limit, threats |
| `security-matrix` | IN_SCOPE | role × action |
| `permission` | IN_SCOPE | evaluate RBAC/ABAC |
| `pii` | IN_SCOPE | mask/encrypt/reveal |
| `pdpa` | IN_SCOPE | consent/retention/DSR |
| `audit-log` | IN_SCOPE | immutable chain |
| `drm` / `watermark` | IN_SCOPE | canvas shuffle, forensic |
| `offline-license` | IN_SCOPE | device-bound license |
| `kyc` / `identity` | IN_SCOPE | creator verification |
| `line-compliance` | IN_SCOPE | LINE/PDPA policy |
| `entitlement` | READ_ONLY | สิทธิ์เนื้อหา |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
middleware.ts                 tenant + auth + CSP + headers
lib/security/csp-header.ts    CSP builder
components/admin/             permission matrix, user table, KYC drawer
components/kyc/               KYC wizard
app/(admin)/dashboard/audit-logs/
app/(admin)/admin/kyc-queue/
app/(liff)/consent/
app/(liff)/profile/kyc/
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `middleware.ts` | มีแล้ว | CSP ต่อ shell + tenant headers |
| `components/admin/permission-matrix-builder.tsx` | มีแล้ว | บันทึก rule + preview |
| `components/admin/user-table/UniversalUserTable.tsx` | มีแล้ว | mask/reveal + audit
| `components/admin/kyc-modal/KycInspectionDrawer.tsx` | มีแล้ว | approve/reject + reason
| `app/(admin)/dashboard/audit-logs/page.tsx` | มีแล้ว | filter + verify chain
| `app/(liff)/consent/page.tsx` | มีแล้ว | consent revoke

### **6.3 Shell Composition**

Admin ใช้ `WebShell`; consent/KYC upload ใช้ `LiffShell` (หรือ WebShell ตาม `resolveShell`)

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `mask_reveal` | `{ module, subjectIdHash, adminId }` | PDPA audit |
| `audit_verify` | `{ ok, checked }` | integrity |
| `device_blocked` | `{ reason }` | anti-sharing |
| `consent_changed` | `{ scope, granted }` | PDPA |
| `kyc_decision` | `{ status, reviewedBy }` | compliance |

---

## **8. Security, Privacy & Compliance**

* Secret อยู่ใน server env / `*_FILE` เท่านั้น
* CSP แยก LIFF/Web; `frame-ancestors` เฉพาะ LINE เมื่อเป็น LIFF
* Mask โดย default; reveal ต้องมี permission + reason + audit
* PDPA: consent, retention, DSR, data minimization
* DRM: forensic watermark ฝัง user hash; canvas shuffling; offline license ผูก device
* Audit เป็น append-only + hash chain; ห้ามลบ

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`PermissionDialog`, `PrePermissionSheet`, admin components), diff-only, contract-first, zero redundant permission checks

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | permission evaluation, mask, hash chain |
| Contract | `test-phase163-contracts.ts` | schema, no secret, CSP |
| Integration | Postgres + Redis | audit tamper, device limit |
| Security | SAST/DAST + dependency scan | OWASP |

**Gate Conditions:** typecheck, build, contract test, audit verify, no critical/high

**Self-Healing:** CSP violation → report + ปรับ directive; audit mismatch → freeze + alert; device abuse → block + notify; consent missing → หยุด collect

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine
* [ ] Gate 4: Security Audit (pentest, secrets, CSP)
* [ ] Gate 5: Memory Check
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-163`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Permission evaluator | `permission` service | unit ครบ
| 2 | Mask/reveal + audit | `pii` + admin UI | reveal audited
| 3 | Audit chain verify | `audit-log` + page | tamper detect
| 4 | Device binding | offline license | limit enforced
| 5 | Forensic watermark | reader/player | ระบุ user ได้
| 6 | Canvas shuffling | dual DRM reader | ภาพถูกต้อง
| 7 | PDPA consent/DSR | consent page + API | revoke ได้
| 8 | KYC queue | admin drawer | approve/reject
| 9 | CSP per shell | middleware | ไม่มี unsafe ที่ไม่จำเป็น
| 10 | QA & docs | `test-phase163`, ADR-163 | gate ครบ

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_SECURITY_V2=false` → staging → audit drill → production

**Rollback:** ปิด flag ได้ แต่ห้ามปิด audit/DRM ใน production โดยไม่มี incident approval

| Risk | Impact | Mitigation |
|---|---|---|
| Mask รั่ว | PDPA | server-side mask + audit |
| Audit ถูกแก้ | สืบสวนไม่ได้ | hash chain + WORM storage |
| DRM ทำให้อ่านไม่ได้ | UX | fallback render + feature flag |
| Device block ผิด | ผู้ซื้อจริงโดน | grace + support override |
| Secret หลุด | ระดับสูง | scan + rotate + gitleaks |

---

## **14. Definition of Done**

* Permission และ mask ถูกบังคับที่ server
* Audit chain ตรวจการแก้ไขได้
* Device binding และ forensic watermark ทำงาน
* PDPA consent/retention/DSR ครบ
* KYC queue อนุมัติ/ปฏิเสธได้พร้อมเหตุผล
* `test-phase163-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-163 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 163 ปิดชั้นความปลอดภัยของแพลตฟอร์ม: สิทธิ์ละเอียด การปิดบังข้อมูลส่วนบุคคล audit ที่พิสูจน์การแก้ไข และ DRM ที่ผูกกับอุปกรณ์และลายน้ำเฉพาะบุคคล
