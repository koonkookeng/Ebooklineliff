# **Atomic Phase 160: Creator Economy, Finance & Tax Settlement Completion**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 160: Creator Economy & Tax Settlement**

> ต่อจาก Phase 159 โดยใช้ ledger และ contracts เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → 159 Commerce → **160 Creator Economy/Tax** → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-160-FIN
* **PHASE_NAME:** Creator Economy, Finance & Tax Settlement Completion
* **BUSINESS_GOAL:** ทำให้ creator/seller ได้รับเงินถูกต้อง โปร่งใส และตรวจสอบได้:
  1. Revenue share → platform fee → WHT → net payout ถูกต้องระดับสตางค์
  2. Payout request + auto-payout schedule + maker/checker approval
  3. ใบหัก ณ ที่จ่าย (50 ทวิ / ภ.ง.ด.3 / ภ.ง.ด.53) ดาวน์โหลดได้
  4. Affiliate commission และ multi-tenant split กระทบยอดได้
* **SUCCESS_METRICS:**
  * Ledger sum ต่อ payout ตรง 100% (0 diff)
  * WHT คำนวณถูก 100% ของ test vector (3% บุคคล / 5% นิติบุคคล)
  * Payout double-processing = 0 (distributed lock + idempotency)
  * ใบ 50 ทวิ ออกได้ทุก payout ที่จ่ายแล้ว
  * Dashboard แสดงยอด real-time ภายใน 2 วินาที
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/app/(creator)/payout-center/**
apps/frontend/app/(dashboard)/seller/finance/**
apps/frontend/app/(dashboard)/seller/payout/**
apps/frontend/app/(dashboard)/merchant/payouts/**
apps/frontend/app/(dashboard)/merchant/analytics/**
apps/frontend/components/payout/**
apps/frontend/components/finance/**
apps/frontend/components/affiliate/**
apps/frontend/lib/payout/payout-client.ts
apps/frontend/lib/finance/finance-client.ts
apps/frontend/lib/affiliate/affiliate-client.ts
apps/backend/src/modules/payout/**
apps/backend/src/modules/finance/**
apps/backend/src/modules/commission/**
apps/backend/src/modules/affiliate/**
apps/backend/src/modules/tax/**
apps/backend/src/modules/merchant/**
apps/backend/src/modules/analytics/**
packages/shared/src/schemas/finance-contract.ts
packages/shared/src/schemas/payout-clearing.schema.ts
packages/shared/src/schemas/affiliate-contract.ts
packages/shared/src/schemas/tax-contract.ts
packages/shared/src/schemas/merchant-contract.ts
scripts/test-phase160-contracts.ts              # ใหม่
docs/adr/ADR-160-creator-finance-tax.md          # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_159:commercepayment.md
packages/shared/src/schemas/clearinghouse-contract.ts
docs/adr/ADR-114-clearinghouse.md
docs/adr/ADR-153-slip-approval-receiving-banks.md
apps/backend/src/modules/bank-account/**
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration
* เปลี่ยน logic การตรวจสลิป (Phase 159)
* โอนเงินจริงใน sandbox/CI (ใช้ mock gateway)
* commit เลขบัญชีธนาคารจริงหรือ API key

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Transparent creator settlement

  Scenario: Revenue split with tax
    Given an order net amount of 3,500 THB and revenue share 80%
    When the settlement is calculated for an individual creator
    Then platform fee is 700 THB
    Then creator gross is 2,800 THB
    And WHT is 84 THB (3%)
    And net payout is 2,716 THB

  Scenario: Corporate creator
    Given the creator is a legal entity
    When WHT is calculated
    Then the rate is 5%
    And the ledger records the rate used

  Scenario: Double payout protection
    Given a payout request already in PROCESSING
    When another worker picks the same job
    Then the distributed lock prevents a second transfer
    And the second attempt is recorded as a conflict, not a debit

  Scenario: Tax certificate
    Given a completed payout in September 2026
    When the creator opens the tax center
    Then a 50-Tawi PDF for that payout is downloadable
    And the total WHT matches the ledger

  Scenario: Affiliate commission
    Given an order attributed to an affiliate code
    When the order is completed
    Then the commission is recorded at the configured rate
    And the creator net excludes the affiliate share
```

---

## **2. UX/UI Design System**

| Token | Creator Web | Admin Web |
|---|---|---|
| Layout | revenue cards + ledger table | queue + approve panel |
| Density | compact table, sticky totals | compact + audit trail |
| Money | 2-decimal, right aligned, mono | same |
| States | INIT/IDLE/LOADING/SUCCESS/ERROR | same + approval state |

**State machine:** `IDLE` → `REQUESTING` → `PENDING_APPROVAL` → `PROCESSING` → `PAID` | `REJECTED`

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `finance-contract.ts`, `payout-clearing.schema.ts`
* `affiliate-contract.ts`, `tax-contract.ts`, `merchant-contract.ts`
* `clearinghouse-contract.ts` (READ_ONLY)

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/tax-contract.ts`:
```ts
export const WithholdingTaxRateEnum = z.enum(['INDIVIDUAL_3', 'CORPORATE_5', 'EXEMPT_0']);
export const SettlementBreakdownSchema = z.object({
  grossAmount: z.number().nonnegative(),
  platformFee: z.number().nonnegative(),
  creatorGross: z.number().nonnegative(),
  withholdingTax: z.number().nonnegative(),
  whtRate: WithholdingTaxRateEnum,
  affiliateCommission: z.number().nonnegative().default(0),
  netPayout: z.number().nonnegative(),
});
export type SettlementBreakdown = z.infer<typeof SettlementBreakdownSchema>;
```

**กฎ SSOT:** money ใช้ Decimal/number แบบ 2 ตำแหน่งผ่าน helper เดียว; ห้ามปัดเศษกระจัดกระจาย

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema
* ใช้ ledger/`PayoutTransaction`/affiliate เดิม
* ใบภาษีอ้างไฟล์ใน storage เดิม; ถ้าต้องเพิ่ม field `whtRate` ให้ทำ migration แยก

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `payout` | IN_SCOPE | request, approval, gateway |
| `finance` | IN_SCOPE | ledger + balance |
| `commission` / `affiliate` | IN_SCOPE | commission split |
| `tax` | IN_SCOPE | WHT + certificate |
| `merchant` | IN_SCOPE | profile/bank ref |
| `analytics` | IN_SCOPE | revenue aggregates |
| `bank-account` | READ_ONLY | ปลายทางเงิน |
| `resilience` | READ_ONLY | lock/idempotency |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
app/(creator)/payout-center/      creator payout
app/(dashboard)/seller/finance/   ledger
app/(dashboard)/seller/payout/    request form
app/(dashboard)/merchant/payouts/ merchant view
components/payout/               ClearingBoard, PayoutRequestForm
components/finance/              LedgerHistory, RealTimeWalletCard, ReceivingBankManager
components/affiliate/            AffiliateDashboard, LineFlexShareButton
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/payout/PayoutRequestForm.tsx` | มีแล้ว | แสดง breakdown ก่อนยืนยัน
| `components/payout/ClearingBoard.tsx` | มีแล้ว | สถานะ payout + certificate link
| `components/finance/LedgerHistory.tsx` | มีแล้ว | filter + export
| `components/affiliate/AffiliateDashboard.tsx` | มีแล้ว | commission summary
| `app/(dashboard)/merchant/analytics/page.tsx` | มีแล้ว | revenue chart

### **6.3 Shell Composition**

หน้า creator/merchant ใช้ `WebShell` เท่านั้น (Phase 156)

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `settlement_calculated` | `{ payoutId, gross, fee, wht, net }` | audit |
| `payout_requested` | `{ amount, status }` | ops |
| `payout_paid` | `{ payoutId, gatewayRef }` | reconciliation |
| `wht_certificate_issued` | `{ period, urlHash }` | ภาษี |
| `affiliate_commission` | `{ orderId, rate, amount }` | affiliate |

---

## **8. Security, Privacy & Compliance**

* Maker/checker แยกคนอนุมัติ; ต้องมี MFA สำหรับ payout
* Bank account เข้ารหัส (AES-256-GCM) และ mask จนกว่ามี `MASK_REVEAL`
* ห้าม log เลขบัญชีเต็ม/เลขบัตรประชาชน
* PDPA retention สำหรับเอกสารภาษี
* Idempotency + distributed lock ทุกการโอน

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`SettlementBreakdown`, ledger helpers), diff-only, contract-first, zero redundant tax math

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | WHT vectors, rounding, split |
| Contract | `test-phase160-contracts.ts` | schema, no float drift |
| Integration | mock payout gateway | lock/idempotency/retry |
| E2E | Playwright | request → approve → paid → certificate |

**Gate Conditions:** typecheck, build, contract test, ledger 0 diff

**Self-Healing:** lock conflict → retry/DLQ; gateway fail → circuit breaker + manual; certificate fail → queue ใหม่; rounding diff → alert + block payout

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine
* [ ] Gate 4: Security Audit (MFA, mask, no secrets)
* [ ] Gate 5: Memory Check
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-160`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Settlement breakdown | shared schema + pure calc | test vector ครบ |
| 2 | WHT engine | individual/corporate/exempt | 100% ถูก |
| 3 | Payout approval | maker/checker + MFA | double = 0 |
| 4 | Ledger reconcile | payout vs order | 0 diff |
| 5 | 50-Tawi PDF | tax module | ดาวน์โหลดได้ |
| 6 | Affiliate split | commission service | ยอดตรง |
| 7 | Dashboard realtime | merchant analytics | ≤2s |
| 8 | Export | CSV/PDF | permission-aware |
| 9 | QA & docs | `test-phase160`, ADR-160 | gate ครบ |

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_CREATOR_FINANCE_V2=false` → staging → canary → production

**Rollback:** ปิด flag; payout ที่ PROCESSING ต้อง reconcile ก่อน

| Risk | Impact | Mitigation |
|---|---|---|
| ปัดเศษผิด | เงินขาด/เกิน | single rounding helper + diff alert |
| Double payout | เสียเงิน | lock + idempotency + maker/checker |
| WHT ผิด | ภาษีผิด | rate enum + test vectors |
| เลขบัญชีรั่ว | PDPA | encryption + mask |

---

## **14. Definition of Done**

* Settlement ถูกต้องทุก vector และ ledger 0 diff
* Payout มี maker/checker + MFA + lock
* ใบ 50 ทวิ ออกได้ครบ
* Dashboard real-time และ export ได้ตามสิทธิ์
* `test-phase160-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-160 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 160 ปิดระบบ Creator Economy: รายได้โปร่งใส หักภาษีถูกต้อง จ่ายเงินครั้งเดียว และมีเอกสารภาษีครบ โดยอิง ledger เดียวกับ Phase 159
