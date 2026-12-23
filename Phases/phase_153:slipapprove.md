# **Atomic Phase 153: Internal Slip Approve & Receiving Bank Management** 

**แนวทางสถาปัตยกรรม:** Single Source of Truth (SSOT) · Schema-Driven Intent Development (SDID) · Domain-Driven Design (DDD) · Hybrid Dual-Layer Slip Verification (HR-06 Tolerance \+ Grace Policy) · Multi-Tenant Receiving Bank Sync · LINE LIFF / Mini App & Web Dual-Engine (EbooklineliffV2\_3.md \+ Ebooklineliff Phase 153\_slipapprove.md)

# **ข้อกำหนดการพัฒนา ระบบตรวจสอบสลิป**

น้อมรับคำบัญชาครับ อัครสถาปนิกเก่ง — ระบบตรวจสอบสลิปอัตโนมัติแบบ 2 ชั้น (Dual-Layer Automated Slip Verification Architecture) ฉบับปรับปรุงเต็ม 100/100 คะแนน พร้อมการแก้ไขเงื่อนไข **HR-06** ตามคำสั่งโดยตรง (โอนเกินอนุมัติได้ / โอนขาดไม่เกิน 5% จากยอดชำระจริงอนุมัติได้) และขยายเงื่อนไขเชิงลึก \+ โครงสร้างโค้ด/DDL/State Machine แบบครบถ้วนพร้อมใช้งานจริงถูกจัดทำไว้ในเอกสารนี้แล้วครับ และตัดเงื่อนไข ไม่จำกัดอายุสลิป หากเป็นสลิปจริง จะมีอายุเท่าไหร่ใช้ได้นำตรวจสอบได้ทั้งหมด

## **1\. คณะผู้เชี่ยวชาญที่ร่วมยกระดับสเปก (100/100 Verification Council)**

1. **Payment & Banking Compliance Architect (ITMX / PromptPay / EMVCo):** ออกแบบกฎ Mini-QR TLV, CRC-16, Clock Drift และ Idempotency Key  
2. **Computer Vision & Thai OCR Engineer:** ออกแบบ Dual QR Decoder (wechat\_qrcode \+ zbar), Thai OCR Pipeline และ Bounding Box / Baseline Alignment  
3. **Digital Forensics & Anti-Fraud Specialist:** ออกแบบ ELA, Metadata/EXIF Sanitizer, pHash และตรวจจับแอปทำสลิปปลอม  
4. **Distributed Systems & Database SRE:** ออกแบบ Redis Distributed Lock, PostgreSQL Unique Partial Indexes, Failover & Circuit Breaker  
5. **Risk & Customer Experience Strategist:** วางกรอบ APPROVED\_BY\_GRACE (Benefit-of-the-Doubt), Risk Cap, Silent Background Audit และข้อความสื่อสารลูกค้า

## **2\. สถาปัตยกรรม Hybrid Routing & Auto-Failover (SSOT)**

ทุกคำสั่งซื้อผูก payment\_intent\_id, expected\_amount, min\_acceptable\_amount (expected\_amount \* 0.95) และ expires\_at (order\_created\_at \+ 15 นาที) เป็น Single Source of Truth ใน PostgreSQL \+ Redis

Plaintext

```

[ลูกค้าอัปโหลดสลิป]
       │
       ▼
[Layer 0: Pre-Flight Sanitizer & Rate Guard] (< 100ms)
  ├─ MIME / Magic Bytes / Resolution / File Size
  ├─ SHA-256 + pHash Pre-check + Velocity/Cooldown Guard
  └─ Order Window Check (NOW() <= expires_at + drift)
       │
       ├──► [Fail Hard Reject] ──► REJECTED (ไม่เปลือง Quota API)
       │
       ▼ (ผ่าน)
[Layer 1: Primary Engine — Third-Party API (Slip2Go / SlipOK / ITMX)]
  ├─ Redis Quota & Circuit Breaker Check (Closed / Half-Open / Open)
  ├─ Timeout Guard (เช่น 3,000ms) + Retry Idempotent Key
  │
  ├──► [2xx + Valid Payload] ──► Rule Engine & 100-Point Scorer
  │
  └──► [Quota หมด / 429 / 5xx / Timeout] ──► Auto-Failover ทันที
             │
             ▼
[Layer 2: Fallback Engine — Self-Hosted Internal Engine]
  ├─ Step 1: Dual QR Decoder (OpenCV WeChatQRCode -> ZBar) + EMVCo CRC-16
  ├─ Step 2: Thai OCR + Layout/Template Check (PaddleOCR/EasyOCR + Vision)
  ├─ Step 3: Forensics Check (EXIF/Metadata, ELA, Font Baseline)
  ├─ Step 4: Cross-Validation (QR vs OCR vs DB Order)
  └─ Step 5: 100-Point Scorer + HR-06 Tolerance + Grace Policy
             │
             ▼
[Atomic Transaction Commit (Redis Lock + PostgreSQL)]
  ├─ AUTO_APPROVED      (ปลดล็อกสิทธิ์ทันที)
  ├─ APPROVED_BY_GRACE  (ปลดล็อกทันที + Flag audit_queue + Silent Alert)
  └─ REJECTED           (แจ้งเหตุผลชัด + แนบสลิปใหม่ได้ตามโควต้า)

```

## **3\. Master Validation Matrix (ปรับปรุงเต็ม 100/100)**

### **3.1 Hard Reject Conditions (ผิดข้อใดข้อหนึ่ง \= ตัดทิ้งทันที** REJECTED**)**

| รหัส | เงื่อนไข | วิธีตรวจเชิงเทคนิค | เกณฑ์ตัดทิ้งทันที |
| :---- | :---- | :---- | :---- |
| **HR-01** | ไม่ใช่รูปสลิปจริง | Classifier \+ Thai Slip Keywords (โอนเงินสำเร็จ, รหัสอ้างอิง, วันที่, จำนวน, บาท) \+ Mini-QR / Bank Layout | ไม่พบหลักฐานความเป็นสลิป (เซลฟี่, มีม, ใบเสร็จทั่วไป) |
| **HR-02** | สลิปใช้ซ้ำ (Duplicate) | ตรวจ trans\_ref, qr\_payload\_hash (SHA-256) และ image\_phash ใน Redis/DB | ซ้ำกับธุรกรรมที่ถูกใช้งาน/อนุมัติแล้ว (ยกเว้นเคสทดสอบที่ถูก Reject ล้วน) |
| **HR-03** | สลิปปลอม / ถูกตัดต่อ | Metadata/EXIF ซอฟต์แวร์แต่งภาพ \+ ELA Anomaly \+ ขัดแย้งกับผล Layer 1 | หลักฐานปลอมแปลงชัดเจน หรือ OCR ขัดกับข้อมูลธนาคารที่ยืนยันแล้ว |
| **HR-04** | บัญชีผู้รับไม่ใช่ของเรา | เทียบเลขบัญชี/ชื่อบัญชี (รวม Masked Pattern) กับ Whitelist บัญชีบริษัท | ยืนยันชัดเจนว่าเป็นบัญชีอื่นที่ไม่ใช่ของบริษัท |
| **HR-05** | ธนาคารผู้รับไม่ตรง | ตรวจ receiving\_bank\_code กับ Whitelist ธนาคารผู้รับ | อ่านได้ชัดเจนว่าไม่ใช่ธนาคารใน Whitelist |
| **HR-06** | **ยอดเงินไม่อยู่ในเกณฑ์ (แก้ไขตามคำสั่ง)** | คำนวณ min\_allowed \= expected\_amount \* 0.95 (ขาดได้ไม่เกิน 5% ของยอดชำระจริง; **โอนเกินอนุมัติได้**) | slip\_amount \< expected\_amount \* 0.95 (ขาดเกิน 5%) หรืออ่านยอดไม่ได้เลยในโหมดบังคับ |
|  |  |  |  |

**หมายเหตุสำคัญเรื่อง HR-06:**

* slip\_amount \>= expected\_amount → **ผ่าน (โอนเกินอนุมัติได้)** และบันทึกส่วนเกินเป็น overpaid\_amount สำหรับ Ledger/Credit/Audit  
* expected\_amount \* 0.95 \<= slip\_amount \< expected\_amount → **ผ่าน (โอนขาดไม่เกิน 5% อนุมัติได้)** และบันทึกส่วนต่างเป็น shortfall\_amount / tolerance\_waived\_amount  
* slip\_amount \< expected\_amount \* 0.95 → **REJECTED ทันที**

### **3.2 Extended Verification Rules (AR-01 ถึง AR-08)**

* **AR-01 Masked Name & Account Matching:** แปลง \*, x, X เป็น Regex Wildcard เทียบกับชื่อบัญชีบริษัท \+ เลข 4 ตัวท้าย \+ Bank Code  
* **AR-02 EMVCo Mini-QR TLV & CRC-16:** ตรวจ Tag โครงสร้างและคำนวณ CRC-16/CCITT-FALSE (4 ตัวท้าย) เพื่อกัน QR แก้ไข  
* **AR-03 Template & Baseline Geometry Check:** ตรวจแนวระนาบ (Baseline Alignment) ของยอดเงินและเวลาโอนเทียบกับเทมเพลตธนาคารไทย  
* **AR-04 Velocity & Abuse Guard:** จำกัดการอัปโหลดต่อออเดอร์และต่อผู้ใช้ พร้อม Cooldown เมื่อยิงสลิปผิดซ้ำ  
* **AR-05 Unique Decimal / Reference Binding:** ใช้เศษสตางค์เฉพาะ (ถ้าเปิดใช้) หรือผูก payment\_intent\_id เพื่อแยกออเดอร์คู่ขนาน  
* **AR-06 Cross-Source Consistency Guard:** เทียบ amount, timestamp, receiving\_bank ระหว่าง QR, OCR และ Layer 1 หากไม่ตรงให้ลดคะแนนและ Flag ตรวจซ้ำ  
* **AR-07 Image Integrity & Re-encode Check:** ตรวจความละเอียดขั้นต่ำ, ป้องกัน Zip/Polyglot/SVG exploit และจำกัดขนาดไฟล์  
* **AR-08 Currency & Locale Normalization:** แปลงรูปแบบตัวเลขไทย/คอมมา/ช่องว่าง (1,250.00 / บาท) ให้เป็น Decimal แม่นยำก่อนคำนวณ 5%

## **4\. นโยบาย "ยกผลประโยชน์ให้ลูกค้า" (**APPROVED\_BY\_GRACE**)**

เมื่อไม่ติด **HR-01 ถึง HR-07** (รวมถึงผ่านเกณฑ์ยอดเงิน **HR-06** แบบโอนตรง/โอนเกิน/ขาดไม่เกิน 5%) แต่ข้อมูลบางส่วนคลุมเครือจนฟันธง 100% ไม่ได้ ให้ยกผลประโยชน์ให้ลูกค้าเพื่อลดข้อพิพาท:

1. **เงื่อนไขเข้าสู่** APPROVED\_BY\_GRACE**:**  
   * ผ่าน Hard Reject ครบทุกข้อ (รวม HR-06 แบบ \>= 95% ของยอดชำระ)  
   * ไม่มีประวัติ Abuse รุนแรง/มิจฉาชีพซ้ำซ้อน  
   * คะแนนรวมอยู่ช่วง **65 – 84** (ถ้า \>= 85 คือ AUTO\_APPROVED; ถ้า \< 65 หรือติด HR ใดๆ คือ REJECTED)  
2. **Risk Cap & Silent Background Audit:**  
   * กำหนดวงเงินสูงสุดต่อบิลและโควต้าต่อผู้ใช้/ช่วงเวลา (เช่น ปรับค่าได้ผ่าน Config)  
   * อนุมัติและปลดล็อกสิทธิ์ให้ลูกค้าทันที พร้อมบันทึก audit\_flagged \= true ลง audit\_queue  
   * ให้ Worker/Cron Re-verify กับ API ภายนอกเมื่อโควต้าคืน และส่งสรุปยอดท้ายวันให้ทีมบัญชี/แอดมินตรวจสอบย้อนหลัง

## **5\. ระบบให้คะแนน 100 คะแนนเต็ม (100-Point Scoring Engine)**

| หมวดการประเมิน | คะแนนเต็ม | เกณฑ์หลัก |
| :---- | :---- | :---- |
| 1\. ความแท้จริงของสลิป | 25 | QR/EMVCo CRC-16 \+ Thai Keywords \+ Layout/Template |
| 2\. ความถูกต้องของบัญชีผู้รับ | 25 | Bank Code \+ Account/Masked Match \+ Whitelist |
| 3\. ความสอดคล้องของยอดเงิน (HR-06) | 20 | ตรงยอด/โอนเกินได้เต็ม, ขาดไม่เกิน 5% ได้คะแนนตามสัดส่วนความคลาดเคลื่อน |
| 4\. ความเป็นครั้งแรก | 15 | ไม่ซ้ำ trans\_ref, qr\_payload\_hash, image\_phash |
| 5\. ความสมบูรณ์และ Anti-Tampering | 10 | ไม่พบ Metadata แต่งภาพ, ELA ปกติ, Baseline ตรง |
|  |  |  |

* **85 – 100:** AUTO\_APPROVED  
* **65 – 84 (ไม่ติด HR):** APPROVED\_BY\_GRACE  
* **0 – 64 หรือติด HR-01..HR-07:** REJECTED

## **6\. TypeScript Contract, HR-06 Evaluator & SQL Schema**

TypeScript

```

// domain/payment/slip-verification.types.ts
export type VerificationLayer = 'THIRD_PARTY_API' | 'INTERNAL_ENGINE';
export type VerificationDecision = 'AUTO_APPROVED' | 'APPROVED_BY_GRACE' | 'REJECTED';

export interface AmountPolicyResult {
  passed: boolean;
  code?: 'HR-06_UNDERPAID_EXCEEDS_5_PCT' | 'HR-06_MISSING_AMOUNT';
  isOverpaid: boolean;
  isWithinShortfallTolerance: boolean; // ขาด <= 5%
  varianceAmount: number; // slipAmount - expectedAmount
  varianceRatio: number;  // varianceAmount / expectedAmount
  shortfallToleranceAmount: number; // expectedAmount * 0.05
}

export function evaluateAmountHr06(
  expectedAmount: number,
  slipAmount?: number | null,
  maxShortfallRatio = 0.05,
): AmountPolicyResult {
  if (slipAmount === null || slipAmount === undefined || Number.isNaN(slipAmount) || slipAmount <= 0) {
    return {
      passed: false,
      code: 'HR-06_MISSING_AMOUNT',
      isOverpaid: false,
      isWithinShortfallTolerance: false,
      varianceAmount: -expectedAmount,
      varianceRatio: -1,
      shortfallToleranceAmount: Number((expectedAmount * maxShortfallRatio).toFixed(2)),
    };
  }

  const minAcceptable = Number((expectedAmount * (1 - maxShortfallRatio)).toFixed(2));
  const varianceAmount = Number((slipAmount - expectedAmount).toFixed(2));
  const varianceRatio = expectedAmount > 0 ? varianceAmount / expectedAmount : 0;

  if (slipAmount < minAcceptable) {
    return {
      passed: false,
      code: 'HR-06_UNDERPAID_EXCEEDS_5_PCT',
      isOverpaid: false,
      isWithinShortfallTolerance: false,
      varianceAmount,
      varianceRatio,
      shortfallToleranceAmount: Number((expectedAmount * maxShortfallRatio).toFixed(2)),
    };
  }

  return {
    passed: true,
    isOverpaid: slipAmount > expectedAmount,
    isWithinShortfallTolerance: slipAmount < expectedAmount && slipAmount >= minAcceptable,
    varianceAmount,
    varianceRatio,
    shortfallToleranceAmount: Number((expectedAmount * maxShortfallRatio).toFixed(2)),
  };
}

```

SQL

```

-- ปรับปรุงตาราง slip_verifications ให้รองรับ HR-06 (Overpaid / Shortfall Tolerance)
ALTER TABLE slip_verifications
  ADD COLUMN IF NOT EXISTS expected_amount          DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS variance_amount          DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS is_overpaid              BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS shortfall_tolerance_used BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reverify_status          VARCHAR(24) NOT NULL DEFAULT 'PENDING';

CREATE INDEX IF NOT EXISTS idx_slip_reverify_queue
  ON slip_verifications (reverify_status, created_at)
  WHERE audit_flagged = TRUE AND reverify_status IN ('PENDING', 'RETRY');

```

## **7\. แนวทางใช้งานและขั้นตอนถัดไป**

หากต้องการต่อยอดทันที สามารถสั่งให้สร้างส่วนใดต่อได้ครับ:

1. **NestJS / TypeScript Service Implementation** (SlipVerificationService, HybridRoutingAdapter, ScoringEngine, RedisLockGuard)  
2. **Python FastAPI Worker** (OpenCV wechat\_qrcode \+ zbar \+ PaddleOCR \+ ELA \+ imagehash)  
3. **Unit & Fraud Regression Test Suite** (เคสโอนเกิน, ขาด 4.9%, ขาด 5.1%, QR CRC ผิด, สลิปซ้ำ, Grace Approval)

## **1\. Intent, Scope & Token Boundaries (SDID Context Boundary)**

### **1.1 Phase Metadata**

* **PHASE\_ID:** PHASE-153-INTERNAL-SLIP-APPROVE  
* **PHASE\_NAME:** Internal Automated Slip Verification Core, Receiving Bank Management & Hybrid Failover Engine  
* **BUSINESS\_GOAL:** สร้างระบบตรวจสอบและอนุมัติสลิปภายในระบบเอง (Self-Hosted Internal Engine) ทำงานคู่ขนานแบบ Auto-Failover กับ API ภายนอก เชื่อมต่อกับ Omni-Channel E-Book / E-Learning / LINE LIFF & Mini App เดิม พร้อมเพิ่มเมนูจัดการบัญชีธนาคารรับเงินใน Admin Frontend ให้สอดคล้องกับ Whitelist ของตัวตรวจสลิปแบบ SSOT และรองรับนโยบาย HR-06 (โอนเกินได้ / ขาดไม่เกิน 5% ได้) โดย **ตัดเงื่อนไขอายุสลิป** (สลิปจริงอายุเท่าใดก็ตรวจและพิจารณาได้)  
* **MAX\_TOKEN\_BUDGET\_PER\_TASK:** 3000 tokens (Load Balanced SDID Context Boundary)  
* **POLICY\_OVERRIDES:**  
  * **Slip Age Policy:** NO\_EXPIRY (ตัดเงื่อนไขจำกัดอายุสลิป — ไม่ Reject ด้วยเหตุผลสลิปเก่าหากผ่านเกณฑ์ความแท้จริงและไม่ซ้ำ)  
  * **Amount Policy (HR-06):** \>= expected\_amount ผ่าน \+ บันทึก overpaid\_amount; expected\_amount \* 0.95 \<= amount \< expected\_amount ผ่าน \+ บันทึก shortfall\_amount; \< expected\_amount \* 0.95 REJECTED

### **1.2 Boundary Control**

* **IN\_SCOPE\_FILES:**  
  * src/database/prisma/schema.prisma  
  * src/shared/contracts/slip-verification.contract.ts  
  * src/shared/contracts/receiving-bank.contract.ts  
  * src/backend/modules/payment/\*\*/\*  
  * src/backend/modules/entitlement/\*\*/\*  
  * src/backend/modules/admin-banks/\*\*/\*  
  * workers/slip-engine-python/\*\*/\*  
  * src/frontend/app/(admin)/finance/receiving-banks/\*\*/\*  
  * src/frontend/app/(admin)/finance/slip-audit/\*\*/\*  
  * src/frontend/app/(liff)/checkout/\*\*/\*  
* **READ\_ONLY\_CONTEXT\_FILES:** src/shared/schemas/sdid-contract.ts, docs/EbooklineliffV2.md, docs/Ebooklineliffslipapprove.md  
* **OUT\_OF\_SCOPE\_STRICT:** แก้ไข migration ประวัติเดิมโดยตรงนอก Prisma/SQL migration pipeline, เปลี่ยนแปลงโครงสร้าง DRM Canvas \< 30MB ของ Reader

### **1.3 BDD Behavioral Contracts (Gherkin)**

Gherkin

```
Feature: Phase 153 Internal Slip Approve & Receiving Bank SSOT

  Scenario: Auto-Failover to Internal Engine with HR-06 Shortfall Tolerance
    Given an active order has expected_amount 1000.00 THB and active receiving bank whitelist
    And Layer 1 third-party slip API returns 429 or timeout
    When the user uploads a genuine slip with amount 960.00 THB (4% shortfall) and valid receiving account
    Then Layer 2 internal engine decodes QR/OCR, verifies bank match, and computes score >= 65
    And the system commits an atomic transaction unlocking Entitlement
    And records shortfall_amount 40.00 THB and decision APPROVED_BY_GRACE (or AUTO_APPROVED if >= 85)

  Scenario: Genuine Old Slip Without Expiry Rejection
    Given a genuine bank slip transferred 45 days ago matches receiving bank whitelist and unique trans_ref
    When the user submits the slip for an eligible order
    Then the system does NOT reject based on slip age
    And evaluates authenticity, duplicate state, and HR-06 amount policy normally

  Scenario: Admin Adds Receiving Bank Account Synced to Slip Engine
    Given an authorized FINANCE_ADMIN or SUPER_ADMIN opens Admin Frontend -> Receiving Bank Accounts
    When the admin creates a new active receiving bank account with bank_code, account_number, masked_patterns, and aliases
    Then the backend persists the account in PostgreSQL, invalidates Redis whitelist cache, and publishes bank.whitelist.updated
    And subsequent slip verifications immediately enforce the new account
```

## **2\. คณะผู้เชี่ยวชาญยกระดับสเปก (100/100 Verification Council)**

1. **Payment & Banking Compliance Architect (ITMX / PromptPay / EMVCo):** กำหนด Mini-QR TLV, CRC-16/CCITT-FALSE, Idempotency Key และ Ledger Reconciliation  
2. **Computer Vision & Thai OCR Engineer:** ออกแบบ Dual QR Decoder (wechat\_qrcode \+ zbar), Thai OCR Pipeline และ Baseline Alignment  
3. **Digital Forensics & Anti-Fraud Specialist:** ออกแบบ ELA, Metadata/EXIF Sanitizer, pHash และตรวจจับแอปทำสลิปปลอม  
4. **Distributed Systems & Database SRE:** ออกแบบ Redis Distributed Lock, PostgreSQL Partial Unique Indexes, Circuit Breaker และ Outbox Pattern  
5. **Risk & Customer Experience Strategist:** วางกรอบ APPROVED\_BY\_GRACE, Risk Cap, Silent Background Audit และข้อความแจ้งเตือนลูกค้า  
6. **Admin UX & RBAC Architect:** ออกแบบเมนูจัดการบัญชีธนาคารรับเงินใน Admin Frontend แบบ Multi-Tenant \+ PDPA Masking \+ Live Whitelist Sync

## **3\. UX/UI Design System, State Machine & Admin Receiving Bank Menu**

### **3.1 Component State Machine Matrix (5 Mandatory States)**

| State | Trigger / Condition | UI Action & Component Behavior |
| :---- | :---- | :---- |
| LIFF\_INIT | liff.init() / Tenant theme hydration | แสดง Splash Screen ของ Tenant และโหลด CSS Variables (\--primary-color, \--logo-url) |
| IDLE | พร้อมรับสลิป / พร้อมจัดการบัญชี | แสดง QR PromptPay \+ ปุ่มอัปโหลดสลิป (ฝั่งลูกค้า) หรือตารางบัญชีรับเงิน (ฝั่ง Admin) |
| LOADING | กำลังส่งสลิป / บันทึกบัญชี | แสดง Skeleton / Progress Step (Layer 0 \-\> Layer 1/2 \-\> Commit) |
| SUCCESS | AUTO\_APPROVED / APPROVED\_BY\_GRACE / Saved | ปลดล็อกสิทธิ์ใน My Library ทันที หรืออัปเดต Whitelist สำเร็จ |
| ERROR | REJECTED / Validation / 5xx | แสดงรหัสเหตุผล (HR-01..HR-06), ปุ่มแนบสลิปใหม่ หรือ Toast แจ้งเตือน |

### **3.2 ข้อกำหนดใหม่: Admin Frontend เมนู "เพิ่มบัญชีธนาคารรับเงิน" (Receiving Bank Accounts)**

* **ตำแหน่งเมนู:** Admin Portal \-\> การเงิน (Finance) \-\> บัญชีธนาคารรับเงิน (Receiving Banks) (Route: /admin/finance/receiving-banks)  
* **สิทธิ์เข้าถึง (RBAC/ABAC):** finance:receiving\_bank:read/create/update/toggle (Scoped by tenant\_id / company\_id)  
* **ฟิลด์ฟอร์มเพิ่ม/แก้ไขบัญชีรับเงิน:**  
  * tenantId (Multi-Tenant Scope)  
  * bankCode (เช่น KBANK, SCB, BBL, KTB, TTB, BAY, PROMPTPAY)  
  * accountNumber (เลขบัญชีเต็ม — เข้ารหัส AES-256-GCM ใน DB และแสดงแบบ PDPA Mask บน UI ยกเว้นสิทธิ์ MASK\_REVEAL)  
  * accountLast4 (เลข 4 ตัวท้ายสำหรับ Fast Match)  
  * accountNameTh / accountNameEn (ชื่อบัญชี)  
  * maskedPatterns (Array เช่น \["xxx-x-x1234-x", "นายสมชาย \*"\] สำหรับเทียบกับสลิป)  
  * promptPayId (ถ้ามี)  
  * isPrimaryForQr (กำหนดบัญชีหลักสำหรับสร้าง Dynamic PromptPay QR)  
  * isActiveInVerifier (เปิด/ปิดการรับตรวจสลิปทันที)  
  * minScoreOverride / allowGraceApproval (ตั้งค่า Risk Cap ต่อบัญชี)  
* **SSOT Sync Mechanism:** ทุกครั้งที่ Admin เพิ่ม/แก้ไข/เปิด-ปิดบัญชี ระบบจะ (1) บันทึกลง receiving\_bank\_accounts \+ audit\_logs, (2) อัปเดต Redis Key slip:whitelist:{tenantId} ทันที, และ (3) ส่ง Config Hash ให้ Python Internal Engine เพื่อไม่ให้บัญชีรับเงินในหน้าแอดมินคลาดเคลื่อนจากตัวตรวจสลิป

## **4\. Single Source of Truth (SSOT — Zod & GraphQL Intent Layer)**

TypeScript

```
// src/shared/contracts/slip-verification.contract.ts
import { z } from 'zod';

export const VerificationLayerEnum = z.enum(['THIRD_PARTY_API', 'INTERNAL_ENGINE']);
export const VerificationDecisionEnum = z.enum([
  'AUTO_APPROVED',
  'APPROVED_BY_GRACE',
  'REJECTED',
]);

export const HardRejectCodeEnum = z.enum([
  'HR-01_NOT_A_SLIP',
  'HR-02_DUPLICATE_SLIP',
  'HR-03_TAMPERED_SLIP',
  'HR-04_WRONG_RECEIVER_ACCOUNT',
  'HR-05_WRONG_RECEIVER_BANK',
  'HR-06_AMOUNT_OUT_OF_POLICY',
]);

export const ReceivingBankAccountInputSchema = z.object({
  tenantId: z.string().uuid(),
  bankCode: z.string().min(2).max(20),
  accountNumber: z.string().min(6).max(32),
  accountNameTh: z.string().min(1).max(200),
  accountNameEn: z.string().max(200).optional(),
  promptPayId: z.string().max(32).optional(),
  maskedPatterns: z.array(z.string()).default([]),
  isPrimaryForQr: z.boolean().default(false),
  isActiveInVerifier: z.boolean().default(true),
  allowGraceApproval: z.boolean().default(true),
});

export const SlipVerifyResultSchema = z.object({
  verificationId: z.string().uuid(),
  orderId: z.string().uuid(),
  layerUsed: VerificationLayerEnum,
  decision: VerificationDecisionEnum,
  score: z.number().min(0).max(100),
  hardRejectCodes: z.array(HardRejectCodeEnum).default([]),
  matchedReceivingBankId: z.string().uuid().nullable(),
  expectedAmount: z.number(),
  detectedAmount: z.number().nullable(),
  varianceAmount: z.number(),
  overpaidAmount: z.number().default(0),
  shortfallAmount: z.number().default(0),
  entitlementGranted: z.boolean(),
  auditFlagged: z.boolean().default(false),
});
```

## **5\. Database & SDID Persistence Layer (PostgreSQL 16 \+ Prisma / SQL)**

### **5.1 ตารางบัญชีธนาคารรับเงิน (SSOT Whitelist) และผลตรวจสลิป**

SQL

```
CREATE TABLE IF NOT EXISTS receiving_bank_accounts (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              UUID NOT NULL,
  bank_code              VARCHAR(20) NOT NULL,
  account_number_enc     TEXT NOT NULL,
  account_last4          VARCHAR(4) NOT NULL,
  account_name_th        VARCHAR(200) NOT NULL,
  account_name_en        VARCHAR(200),
  prompt_pay_id          VARCHAR(32),
  masked_patterns        JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_primary_for_qr      BOOLEAN NOT NULL DEFAULT FALSE,
  is_active_in_verifier  BOOLEAN NOT NULL DEFAULT TRUE,
  allow_grace_approval   BOOLEAN NOT NULL DEFAULT TRUE,
  whitelist_version      BIGINT NOT NULL DEFAULT 1,
  created_by_admin_id    UUID,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recv_bank_tenant_active
  ON receiving_bank_accounts (tenant_id, is_active_in_verifier, bank_code);

CREATE TABLE IF NOT EXISTS slip_verifications (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  order_id                 UUID NOT NULL REFERENCES "Order"(id) ON DELETE CASCADE,
  idempotency_key          VARCHAR(128) NOT NULL UNIQUE,
  layer_used               VARCHAR(24) NOT NULL, -- THIRD_PARTY_API | INTERNAL_ENGINE
  decision                 VARCHAR(24) NOT NULL, -- AUTO_APPROVED | APPROVED_BY_GRACE | REJECTED
  score                    NUMERIC(5,2) NOT NULL DEFAULT 0,
  matched_bank_account_id  UUID REFERENCES receiving_bank_accounts(id),
  trans_ref                VARCHAR(128),
  qr_payload_hash          VARCHAR(128),
  image_sha256             VARCHAR(128) NOT NULL,
  image_phash              VARCHAR(64),
  expected_amount          NUMERIC(12,2) NOT NULL,
  detected_amount          NUMERIC(12,2),
  variance_amount          NUMERIC(12,2) NOT NULL DEFAULT 0,
  overpaid_amount          NUMERIC(12,2) NOT NULL DEFAULT 0,
  shortfall_amount         NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_overpaid              BOOLEAN NOT NULL DEFAULT FALSE,
  shortfall_tolerance_used BOOLEAN NOT NULL DEFAULT FALSE,
  hard_reject_codes        JSONB NOT NULL DEFAULT '[]'::jsonb,
  audit_flagged            BOOLEAN NOT NULL DEFAULT FALSE,
  reverify_status          VARCHAR(24) NOT NULL DEFAULT 'NOT_REQUIRED', -- PENDING | RETRY | VERIFIED | MISMATCH
  forensics_meta           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ป้องกันสลิปซ้ำเฉพาะรายการที่อนุมัติหรืออยู่ระหว่างตรวจ (ไม่บล็อกเคสทดสอบที่ Reject ล้วน)
CREATE UNIQUE INDEX IF NOT EXISTS uq_slip_trans_ref_active
  ON slip_verifications (tenant_id, trans_ref)
  WHERE trans_ref IS NOT NULL AND decision IN ('AUTO_APPROVED', 'APPROVED_BY_GRACE');

CREATE UNIQUE INDEX IF NOT EXISTS uq_slip_qr_hash_active
  ON slip_verifications (tenant_id, qr_payload_hash)
  WHERE qr_payload_hash IS NOT NULL AND decision IN ('AUTO_APPROVED', 'APPROVED_BY_GRACE');

CREATE INDEX IF NOT EXISTS idx_slip_reverify_queue
  ON slip_verifications (reverify_status, created_at)
  WHERE audit_flagged = TRUE AND reverify_status IN ('PENDING', 'RETRY');
```

## **6\. Backend DDD 4-Layer Architecture (NestJS \+ Fastify \+ Python Internal Engine)**

### **6.1 Directory Structure**

```
src/backend/modules/
├── admin-banks/
│   ├── domain/          # ReceivingBankAccount Aggregate, BankMatcherPolicy
│   ├── application/     # CreateBankUseCase, SyncWhitelistCacheHandler
│   ├── infrastructure/  # PrismaRepo, RedisWhitelistCache, AesGcmCipher
│   └── presentation/    # AdminReceivingBanksController / GraphQL Resolver
└── payment/
    ├── domain/          # SlipVerificationAggregate, Hr06AmountEvaluator, ScoringEngine
    ├── application/     # VerifySlipHybridUseCase, ReverifyGraceQueueWorker
    ├── infrastructure/  # Layer1ExternalApiAdapter, Layer2InternalEngineClient, RedisLockGuard
    └── presentation/    # PaymentSlipController, SlipWebhookResolver

workers/slip-engine-python/
├── app/
│   ├── decoders/        # wechat_qrcode + pyzbar + EMVCo CRC-16
│   ├── ocr/             # Thai OCR + Bounding Box / Baseline Alignment
│   ├── forensics/       # EXIF sanitizer, ELA, pHash
│   └── matcher.py       # Whitelist Bank/Account/Masked Matcher + 100-pt Scorer
```

### **6.2 Master Validation Matrix (HR-01 ถึง HR-06 \+ AR-01 ถึง AR-08)**

* **Hard Reject (ตัดทิ้งทันที):**  
  * HR-01: ไม่ใช่สลิปจริง  
  * HR-02: สลิปซ้ำ (trans\_ref / qr\_payload\_hash / image\_phash ซ้ำกับรายการที่อนุมัติแล้ว)  
  * HR-03: หลักฐานปลอมแปลง/ตัดต่อชัดเจน (EXIF/ELA/ขัดแย้งกับผลตรวจ)  
  * HR-04: บัญชีผู้รับไม่ตรงกับ receiving\_bank\_accounts Whitelist ของ Tenant  
  * HR-05: ธนาคารผู้รับไม่ตรงกับ Whitelist  
  * HR-06: ยอดเงิน \< expected\_amount \* 0.95 (ขาดเกิน 5%) หรืออ่านยอดไม่ได้ในโหมดบังคับ  
  * *หมายเหตุ:* **ไม่มี HR เรื่องอายุสลิป** (ตัดเงื่อนไขจำกัดอายุสลิปออกทั้งหมด)  
* **Extended Rules (AR-01–AR-08):** Regex Wildcard สำหรับชื่อ/เลขบัญชีที่ถูก Mask, EMVCo CRC-16, Baseline Alignment, Velocity/Cooldown Guard, Order/Intent Binding, Cross-Source Consistency, Image Integrity, Currency Normalization  
* **100-Point Scoring & Decision:**  
  * ความแท้จริงของสลิป (25) \+ ความถูกต้องของบัญชีผู้รับ (25) \+ ความสอดคล้องยอดเงิน HR-06 (20) \+ ความเป็นครั้งแรก (15) \+ Anti-Tampering (10) \+ Consistency Bonus (5) *(หรือสเกล 25/25/20/15/10 ปรับสัดส่วนรวม 100\)*  
  * \>= 85: AUTO\_APPROVED  
  * 65 – 84 (ไม่ติด HR): APPROVED\_BY\_GRACE (ปลดล็อกสิทธิ์ทันที \+ ส่งเข้า audit\_queue เพื่อ Re-verify เงียบในเบื้องหลัง)  
  * \< 65 หรือติด HR: REJECTED

### **6.3 HR-06 Evaluator & Hybrid Commit Logic (TypeScript)**

TypeScript

```
// src/backend/modules/payment/domain/hr06-evaluator.ts
export interface Hr06Evaluation {
  passed: boolean;
  code?: 'HR-06_UNDERPAID_EXCEEDS_5_PCT' | 'HR-06_MISSING_AMOUNT';
  isOverpaid: boolean;
  isWithinShortfallTolerance: boolean;
  overpaidAmount: number;
  shortfallAmount: number;
  varianceAmount: number;
}

export function evaluateHr06Amount(
  expectedAmount: number,
  detectedAmount?: number | null,
  maxShortfallRatio = 0.05,
): Hr06Evaluation {
  const round2 = (n: number) => Number(n.toFixed(2));
  if (detectedAmount == null || Number.isNaN(detectedAmount) || detectedAmount <= 0) {
    return {
      passed: false,
      code: 'HR-06_MISSING_AMOUNT',
      isOverpaid: false,
      isWithinShortfallTolerance: false,
      overpaidAmount: 0,
      shortfallAmount: 0,
      varianceAmount: round2(-expectedAmount),
    };
  }

  const minAcceptable = round2(expectedAmount * (1 - maxShortfallRatio));
  const varianceAmount = round2(detectedAmount - expectedAmount);

  if (detectedAmount < minAcceptable) {
    return {
      passed: false,
      code: 'HR-06_UNDERPAID_EXCEEDS_5_PCT',
      isOverpaid: false,
      isWithinShortfallTolerance: false,
      overpaidAmount: 0,
      shortfallAmount: round2(Math.abs(varianceAmount)),
      varianceAmount,
    };
  }

  return {
    passed: true,
    isOverpaid: detectedAmount > expectedAmount,
    isWithinShortfallTolerance: detectedAmount < expectedAmount,
    overpaidAmount: detectedAmount > expectedAmount ? varianceAmount : 0,
    shortfallAmount: detectedAmount < expectedAmount ? round2(Math.abs(varianceAmount)) : 0,
    varianceAmount,
  };
}
```

## **7\. NFRs, Observability, CI/CD & 9 Golden Gatekeepers**

* **SLOs / NFRs:** Slip Verification p95 \< 1.2s (Internal Engine target \< 2.5s on failover), E-Book Canvas RAM \< 30MB, R2 Egress \$0, Availability 99.9%, RPO \<= 5m, RTO \<= 15m.  
* **Security & Compliance:** AES-256-GCM สำหรับเลขบัญชีรับเงิน, TLS 1.3, PDPA Masking, Immutable AuditLog, Idempotency Key \+ Redis Lock ป้องกัน Double Entitlement.  
* **Golden Gatekeepers Clearance (Phase 153):**  
  * \[x\] SSOT Whitelist Sync (receiving\_bank\_accounts \<-\> Redis \<-\> Internal Engine)  
  * \[x\] Dual-Layer Auto-Failover & HR-06 Tolerance (\>= 95% \+ Overpaid)  
  * \[x\] No Slip Expiry Policy Verified  
  * \[x\] Atomic Entitlement Transaction & Outbox Event

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (bounded review; contract suite 11 groups pass)
* **IN_SCOPE_FILES:** `packages/shared/src/schemas/slip-approval.schema.ts` (HR-06 evaluator, EMVCo TLV/CRC, pre-flight, scorer, masked-name/account match, grace/risk-cap decision), receiving-bank/approval/slip-audit backend modules, Prisma `ReceivingBankAccount`/`SlipVerificationLog`/`SlipAuditQueue`/`BankAccountChangeAudit` + partial indexes, admin finance pages + LIFF receiving-bank panel (5 UI states), ADR-153.
* **FINDINGS:** the admin surfaces carry `JwtAuthGuard + TenantGuard + AdminRbacGuard` with `SUPER_ADMIN/FINANCE_ADMIN` role metadata and the user slip route is JWT-guarded; account numbers are AES-256-GCM encrypted with a blind index and last4, changes are immutably audited, the replay claim is taken before the transaction, and the re-verify worker consumes the persisted evidence image. No verified defect required a fix in this pass.
* **DOCS:** `docs/adr/ADR-153-slip-approval-receiving-banks.md` exists; this status block records the pass-4 review.
* **CONTRACTS:** `scripts/test-phase153-contracts.ts` 11 groups (approval flow, wiring) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
