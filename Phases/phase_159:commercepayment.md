# **Atomic Phase 159: Commerce, Payment & Entitlement Hardening**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 159: Commerce, Payment & Entitlement Hardening**

> ต่อจาก Phase 158 โดยใช้ modules และ contracts เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → **159 Commerce/Payment** → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-159-COM
* **PHASE_NAME:** Commerce, Payment & Entitlement Hardening
* **BUSINESS_GOAL:** ปิดวงจรรายได้ให้ปลอดภัยและเร็ว:
  1. Dynamic PromptPay QR + time-bound expiry
  2. Auto slip verification < 1s และ atomic entitlement grant
  3. Wallet / one-click buy และ stackable coupons
  4. Reconciliation / dispute / refund ตรวจสอบได้
  5. Idempotency + circuit breaker ทุก external call
* **SUCCESS_METRICS:**
  * Slip verify end-to-end < 1.2s (p95)
  * Entitlement grant ภายใน atomic transaction เดียว (zero partial unlock)
  * Duplicate slip ถูกปฏิเสธ 100%
  * Wallet ledger sum ตรงกับ order net amount (reconciliation 0 diff)
  * Payment API error rate < 0.1%
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/app/(liff)/cart/**
apps/frontend/app/(liff)/checkout/**
apps/frontend/app/(liff)/orders/**
apps/frontend/app/(liff)/receipt/**
apps/frontend/app/(web)/checkout/**
apps/frontend/app/(web)/wallet/**
apps/frontend/components/cart/**
apps/frontend/components/checkout/**
apps/frontend/components/payment/**
apps/frontend/lib/checkout.ts
apps/frontend/lib/cart.ts
apps/frontend/lib/wallet.ts
apps/frontend/lib/slip-picker.ts
apps/frontend/lib/slip-image.ts
apps/backend/src/modules/cart/**
apps/backend/src/modules/order/**
apps/backend/src/modules/payment/**
apps/backend/src/modules/wallet/**
apps/backend/src/modules/entitlement/**
apps/backend/src/modules/coupon/**
apps/backend/src/modules/promotion/**
apps/backend/src/modules/reconciliation/**
apps/backend/src/modules/clearinghouse/**
apps/backend/src/modules/dispute/**
apps/backend/src/modules/escrow/**
apps/backend/src/modules/bank-account/**
packages/shared/src/schemas/order.schema.ts
packages/shared/src/schemas/payment.schema.ts
packages/shared/src/schemas/promptpay.schema.ts
packages/shared/src/schemas/slip-verification.schema.ts
packages/shared/src/schemas/wallet-contract.ts
packages/shared/src/schemas/entitlement.schema.ts
scripts/test-phase159-contracts.ts              # ใหม่
docs/adr/ADR-159-commerce-payment-hardening.md  # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_158:contentdelivery.md
packages/shared/src/schemas/slip-approval.schema.ts
docs/adr/ADR-153-slip-approval-receiving-banks.md
docs/adr/ADR-115-auto-reconciliation.md
apps/backend/src/modules/security/**
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration
* เปลี่ยนราคา/นโยบายภาษีของ creator (Phase 160)
* แตะ LINE service message (Phase 157)
* commit bank account จริงหรือ API key

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Trustworthy money flow

  Scenario: Dynamic PromptPay
    Given a cart with a 1,234.50 THB total
    When the order is created
    Then a PromptPay QR with the exact amount and reference is returned
    And the QR expires after the configured window

  Scenario: Instant slip verification
    Given a pending order
    When a valid slip image is uploaded
    Then the provider validates transRef, receiving account and amount
    And the order becomes COMPLETED and entitlements are granted in one transaction
    And the whole flow finishes under 1.2s p95

  Scenario: Duplicate slip
    Given a slip whose transRef was already used
    When it is uploaded again
    Then it is rejected
    And no entitlement is granted twice

  Scenario: Underpaid slip needs review
    Given the slip amount is 5% below the order total
    When the verification engine scores it
    Then it enters the manual approval queue
    And the user sees PAYMENT_VERIFYING, not a false success

  Scenario: Wallet one-click
    Given the wallet balance covers the order
    When the user chooses wallet payment
    Then the balance is debited and the order is completed atomically
    And a ledger entry is written
```

---

## **2. UX/UI Design System**

### **2.1 Commerce Tokens**

| Token | LINE Mini App | Web App |
|---|---|---|
| Checkout | single column, sticky CTA | two-column summary |
| Slip upload | photo picker + camera | drag & drop |
| QR | countdown, refresh | countdown, copy payload |
| Wallet | compact | table + filters |

### **2.2 State Machine**

`IDLE` → `CREATING_ORDER` → `AWAITING_PAYMENT` → `VERIFYING_SLIP` → `SUCCESS` | `NEEDS_REVIEW` | `ERROR`

### **2.3 Capability Matrix**

| Action | LINE | Web |
|---|---|---|
| Slip photo | `chooseImage` | file input / drag |
| Share receipt | LINE Flex | print / download PDF |
| Wallet | LIFF checkout | full wallet page |

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `cart.schema.ts`, `order.schema.ts`, `payment.schema.ts`
* `promptpay.schema.ts`, `slip-verification.schema.ts`, `slip-approval.schema.ts`
* `wallet-contract.ts`, `entitlement.schema.ts`
* `coupon-contract.ts`, `promotion.schema.ts`
* `reconciliation-contract.ts`, `clearinghouse-contract.ts`, `dispute-escrow.schema.ts`

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/payment.schema.ts`:
```ts
export const PaymentIntentStateEnum = z.enum([
  'CREATED', 'AWAITING_PAYMENT', 'VERIFYING', 'PAID', 'NEEDS_REVIEW', 'FAILED', 'REFUNDED',
]);
export const EntitlementGrantResultSchema = z.object({
  orderId: z.string().min(1),
  granted: z.array(z.string().min(1)),
  skipped: z.array(z.string().min(1)),
  idempotent: z.boolean(),
});
export type EntitlementGrantResult = z.infer<typeof EntitlementGrantResultSchema>;
```

**กฎ SSOT:** เงินใช้ Decimal เท่านั้น; client ห้ามคำนวณยอดสุดท้ายเอง (server คำนวณและส่งกลับ)

---

## **4. Database & SDID Persistence Layer**

* ไม่มีการเปลี่ยน Schema
* ใช้ `Order`, `OrderItem`, `PaymentSlip`, `Entitlement`, wallet ledger เดิม
* Reconciliation ใช้ตาราง/ledger เดิม
* ถ้าต้องเพิ่ม field (`platform`, `paymentIntentState`) ให้ทำผ่าน migration process ในเฟสแยก

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `cart` / `order` | IN_SCOPE | hybrid cart + order state |
| `payment` | IN_SCOPE | PromptPay + slip verify |
| `bank-account` | READ_ONLY | receiving bank SSOT |
| `wallet` | IN_SCOPE | ledger + debit/credit |
| `entitlement` | IN_SCOPE | atomic grant |
| `coupon` / `promotion` | IN_SCOPE | stackable discounts |
| `reconciliation` / `clearinghouse` | IN_SCOPE | settlement |
| `dispute` / `escrow` | IN_SCOPE | refund/escrow |
| `resilience` | READ_ONLY | circuit breaker + idempotency |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
app/(liff)/checkout/*          flow มือถือ
app/(web)/checkout, wallet     flow เดสก์ท็อป
components/checkout/*          summary, coupon, paywall, PromptPay
components/payment/*           QR, slip drawer, upload
components/cart/HybridCartDrawer.tsx
lib/checkout.ts, cart.ts, wallet.ts, slip-picker.ts
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/checkout/PromptPayCheckout.tsx` | มีแล้ว | countdown + refresh + error
| `components/payment/PromptPayQrModal.tsx` | มีแล้ว | copy payload, expiry
| `components/checkout/SlipUploadModal.tsx` | มีแล้ว | validate magic-byte + size
| `components/cart/HybridCartDrawer.tsx` | มีแล้ว | แยกดิจิทัล/กายภาพ
| `app/(web)/wallet/page.tsx` | มีแล้ว | ledger + top-up
| `app/(liff)/orders/page.tsx` | มีแล้ว | tabs + digital quick access

### **6.3 Shell Composition**

LIFF checkout อยู่ใต้ `LiffShell` เฉพาะเมื่อ `resolveShell` คืน LINE_LIFF; Web checkout ใช้ `WebShell`

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `checkout_started` | `{ orderId, platform, items }` | funnel |
| `slip_verification` | `{ ok, ms, provider, reason }` | SLO |
| `entitlement_granted` | `{ orderId, products, idempotent }` | audit |
| `wallet_ledger` | `{ type, amount, balanceAfter }` | reconciliation |
| `payment_dispute` | `{ orderId, status }` | ops |

---

## **8. Security, Privacy & Compliance**

* Slip image: presigned upload, ไม่ log รูป/เลขบัญชีเต็ม
* Bank account mask จนกว่ามี `MASK_REVEAL`
* ลายเซ็น webhook ตรวจที่ server
* Idempotency key ทุก mutation ที่ตัดเงิน
* Rate limit + velocity check กันสลิปซ้ำ/สแปม
* PDPA: ไม่เก็บข้อมูลบัตร; เฉพาะข้อมูลที่จำเป็น

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`PromptPayCheckout`, `SlipUploadModal`, `payment` services), diff-only, contract-first, zero redundant money math

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | ยอดเงิน, coupon stack, idempotency |
| Contract | `test-phase159-contracts.ts` | schema + Decimal + no client final price |
| Integration | mock EasySlip/SlipOK | success/under/over/duplicate/timeout |
| E2E | Playwright | cart → QR → slip → unlock |

**Gate Conditions:** typecheck, build, contract test, slip p95 < 1.2s

**Self-Healing:** provider timeout → circuit breaker + queue retry; duplicate → reject + audit; amount mismatch → manual queue; wallet race → distributed lock + transaction

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine 5 states
* [ ] Gate 4: Security Audit (no secrets, mask, signature)
* [ ] Gate 5: Memory Check
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-159`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Payment intent state | shared enum + service | state machine test
| 2 | PromptPay expiry/refresh | checkout UI | QR ใหม่ได้
| 3 | Slip preflight | magic byte + size | reject ไฟล์ปลอม
| 4 | Atomic grant | `EntitlementGrantResult` | no partial unlock
| 5 | Duplicate guard | transRef unique + lock | 100% reject
| 6 | Manual review queue | admin slip page | approve/reject
| 7 | Wallet ledger | debit/credit + reconciliation | 0 diff
| 8 | Stackable coupons | checkout summary | ลำดับส่วนลดถูก
| 9 | Dispute/refund | escrow flow | state ครบ
| 10 | QA & docs | `test-phase159`, ADR-159 | gate ครบ

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_CHECKOUT_V2=false` → staging → canary tenant → production

**Rollback:** ปิด flag; payment ที่ค้างอยู่ต้อง reconcile ก่อนปิด

| Risk | Impact | Mitigation |
|---|---|---|
| Partial unlock | เงิน/สิทธิ์ไม่ตรง | single Prisma transaction |
| Duplicate slip | เสียเงิน | unique transRef + Redis lock |
| Provider ล่ม | จ่ายไม่ได้ | circuit breaker + queue + manual |
| Wallet race | ยอดผิด | distributed lock + ledger |
| Client คำนวณราคา | ถูกโกง | server-authoritative total |

---

## **14. Definition of Done**

* Slip verify < 1.2s p95, duplicate = 0, partial unlock = 0
* Wallet ledger ตรงทุก order
* Checkout มี 5 states และ fallback ครบทั้งสอง shell
* `test-phase159-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-159 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 159 ปิดวงจรเงินให้เชื่อถือได้: QR ระบุยอดชัด, สลิปตรวจอัตโนมัติ, สิทธิ์ถูกให้ครั้งเดียวแบบ atomic และมีเส้นทาง reconcile/dispute สำหรับกรณีผิดพลาด
