# PWA Production Sign-Off — Gate 100 / 100 (Phase 172)

> เอกสารรับรองการขึ้น Production สำหรับ 3 Frontend (**Client**, **Creator**, **Admin HQ**)
> บน Next.js 15 App Router ตามสัญญา `Phases/phase_172:pwaweb6.md`
> **กติกา:** ต้องได้ **100 / 100** และ **Zero Blocker** เท่านั้นจึงจะเปิด Traffic

---

## 1. Evidence Contract (แนบใน Release Ticket ครบ 4 ส่วน)

### 1.1 Run Metadata (ต่อ 1 Run)

| Field | Allowed values |
| --- | --- |
| `commitSha` | git SHA (7–40 hex) |
| `tenantId` | tenant ที่ทดสอบ |
| `persona` | `client` \| `creator` \| `admin` |
| `shell` | `web-portal` \| `line-miniapp` |
| `viewport` | `390x844` \| `1024x1366` \| `1440x900` |
| `traceId` | traceId ของ run (ตรงกับ log/artifact) |

### 1.2 Artifact Bundle

| Artifact | ไฟล์/แหล่งที่มา |
| --- | --- |
| HAR / Network Trace | Playwright trace หรือ DevTools HAR ตรวจ `Cache-Control` และ 6 Headers |
| Playwright Trace / Screenshots | `playwright-report/` (ห้ามมี Unmasked PDPA) |
| Lighthouse JSON | `.lighthouseci/` จากการรัน `pnpm exec lhci autorun --config=.lighthouserc.json` |
| Heap Snapshot ของ Reader | CDP `Runtime.takeHeapSnapshot` ระหว่าง `tests/pwa/gate5-reader-memory.spec.ts` |
| Security / PDPA Audit Log | Audit log (append-only + traceId + SHA-256 digest) |

### 1.3 Zero-Blocker Rule (ห้ามมีข้อใดข้อหนึ่ง)

- ❌ `P0` หรือ `P1` เปิดค้าง
- ❌ Stale Financial Cache (`/checkout/*`, `/wallet`, `/receipt/*`, `/seller/finance`, `/seller/payout`, `/payout-center`, `/finance/*`, `/admin/finance/*` ต้อง `no-store` + SW `NetworkOnly`)
- ❌ Unmasked PDPA ใน Screenshot / Log
- ❌ คำนวณ Bundle Discount / WHT (3%/5%) / CV-PV บน Client

### 1.4 Scoring Rule

- 5 Gates × 20 คะแนน = **100 คะแนน**
- แต่ละ Gate มี 4 เกณฑ์ย่อย × 5 คะแนน
- หากเกณฑ์ย่อยใดได้ต่ำกว่า 5/5 → **บล็อก Gate ทันที** (ไม่มีการปัดเศษหรือชดเชยข้ามเกณฑ์)
- คำนวณและตรวจอัตโนมัติด้วย `scripts/pwa-signoff.ts`

```bash
# ตัวอย่างการตรวจสอบหลักฐาน (ไฟล์ evidence JSON ตาม schema ใน scripts/pwa-signoff.ts)
node node_modules/tsx/dist/cli.mjs scripts/pwa-signoff.ts \
  --input artifacts/phase-172/evidence.json \
  --output artifacts/phase-172/signoff-report.json
```

### 1.5 Evidence JSON, SHA-256 Artifact Hashing & Digest

`scripts/pwa-signoff.ts` รองรับทั้ง **flat shape** (แนะนำ) และ **wrapped shape**:

```json
{
  "metadata": {
    "commitSha": "abc1234",
    "tenantId": "default",
    "persona": "client",
    "shell": "web-portal",
    "viewport": "390x844",
    "traceId": "trace-172"
  },
  "artifacts": {
    "har-network-trace": "artifacts/phase-172/har.json",
    "playwright-trace-screenshots": "artifacts/phase-172/trace.zip",
    "lighthouse-json": "artifacts/phase-172/lighthouse.json",
    "reader-heap-snapshot": "artifacts/phase-172/reader.heapsnapshot",
    "security-pdpa-audit-log": "artifacts/phase-172/pdpa-audit.log"
  },
  "p0Open": 0,
  "p1Open": 0,
  "staleFinancialCache": false,
  "unmaskedPdpaInArtifacts": false,
  "clientSideFinancialMath": false,
  "scores": {
    "1": [5, 5, 5, 5],
    "2": [5, 5, 5, 5],
    "3": [5, 5, 5, 5],
    "4": [5, 5, 5, 5],
    "5": [5, 5, 5, 5]
  }
}
```

- `artifactsSha256` คำนวณจาก **เนื้อไฟล์จริง (SHA-256)** เมื่อไฟล์มีอยู่ และระบุ `artifactHashSources` (`file` / `declared-path`) ต่อ artifact
- ถ้าไฟล์ artifact ที่ประกาศไว้ไม่มีอยู่จริง CLI จะ **BLOCK (exit 1)** และบันทึก `Artifact file not found: <path>`
- `evidenceFlags` + `metadata` + คะแนน + `artifactsSha256` ถูกรวมใน `evidenceDigest` (SHA-256) เพื่อตรวจย้อนหลังได้ว่า evidence ไม่ถูกแก้
- CLI รองรับ `--input=<path>` / `--output=<path>` และจะ exit `0` เฉพาะเมื่อได้ **100 / 100** และ Zero Blocker เท่านั้น
- `lhci` (`@lhci/cli`) เป็น external CI tool — หากยังไม่มีในเครื่องให้ติดตั้งใน CI (`pnpm dlx @lhci/cli autorun --config=.lighthouserc.json`) หรือผูกกับ pipeline ก่อนเก็บ `lighthouse-json` เข้า artifact bundle

---

## 2. Scoring Sheet — Expert Verified Production Score

| Gate | หัวข้อ | น้ำหนัก | คะแนนที่ได้ | ผู้ลงนามรับรอง (Sign-Off) | เงื่อนไขบล็อก |
| --- | --- | --- | --- | --- | --- |
| **1** | PWA Installability & Standalone UX | 20 | `__ / 20` | Mobile/PWA Lead | ไม่ผ่าน Manifest/SW/Offline = Block |
| **2** | Responsive Parity (390/1024/1440) | 20 | `__ / 20` | UI/UX Lead | Overflow หรือ Target < 44px (Admin ≥ 48px) = Block |
| **3** | Thin Frontend, SSOT & Zero Stale Finance | 20 | `__ / 20` | Staff Frontend + FinOps | แคชการเงิน/ขาด 6 Headers = Block |
| **4** | App-Like Interactions & Notification Loop | 20 | `__ / 20` | Product/Platform Eng | Push/Deep-Link ผิด Persona = Block |
| **5** | Security, PDPA & Performance Budget | 20 | `__ / 20` | SecOps + Perf Eng | RAM ≥ 30MB / LCP ≥ 2.5s / CLS ≥ 0.1 / INP ≥ 200ms / Leak = Block |
| **รวม** | **Expert Verified Production Score** | **100** | **`100 / 100`** | **Release Commander** | **ต้องได้ 100/100 จึงเปิด Traffic** |

### รายละเอียดเกณฑ์ย่อย

#### Gate 1 — PWA Installability & Standalone UX (20)
1. Manifest & Tenant Theme Injection (`display: standalone`, `start_url`, `scope`, icons 192/512/maskable, `--primary-color`, `--accent-color`, `--font-family`)
2. Service Worker Lifecycle & Canary Update (register/activate/claim, update prompt ไม่ทำลาย draft, purge caches + IDB เมื่อ logout/สลับ tenant)
3. Safe-Area & Standalone Ergonomics (`env(safe-area-inset-*)`, ซ่อน Install Banner ใน `display-mode: standalone`)
4. Offline Fallback & 5 Mandatory States (`/offline` + Retry + `traceId`; `LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR` ครบ 3 กลุ่ม)

#### Gate 2 — Responsive Parity (20)
1. Zero Horizontal Overflow (`scrollWidth <= innerWidth` ทุก route หลัก 390 / 1024 / 1440)
2. Touch Target & Spacing (`>= 44x44px`, Quick Triage `>= 48px`, spacing `>= 8px`)
3. Viewport Layout Parity (Mobile single column + bottom nav 5 ปุ่ม, Tablet drawer/rail + 2 columns, Desktop sidebar 240px + main + contextual panel 300px)
4. Cross-Persona Navigation Consistency (Top Bar 64px, `⌘K`, Locale/Currency/Country badges, Shell Switcher)

#### Gate 3 — Thin Frontend, SSOT & Zero Stale Finance (20)
1. Zero-Cache Financial Policy (`no-store` + SW `NetworkOnly` กับทุก route การเงิน)
2. 6 Context Headers ทุก mutation (`X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key`)
3. Server-Authoritative Pricing & Attribution (ไม่มี bundle/WHT/CV-PV/drift math บน client; `/resolve` คง `enroller`/`campaign`)
4. Step-Up Auth & Idempotency Guard (checkout, slip upload, payout, approve, dispute, Circuit Breaker)

#### Gate 4 — App-Like Interactions & Notification Loop (20)
1. Navigation & Gesture Fidelity (bottom bar, drawer/rail, pull-to-refresh, `overscroll-behavior-y: contain`)
2. Web Push & VAPID Lifecycle (consent ก่อน prompt; ผูก userId+tenantId+persona; unsubscribe ตอน logout)
3. Badging & Deep-Link Routing (`setAppBadge(serverUnread)`; deep link ตรง route)
4. Haptics & Quiet Hours (`vibrate` เฉพาะ user gesture; Critical Security/Circuit Breaker bypass)

#### Gate 5 — Security, PDPA & Performance Budget (20)
1. Reader Memory & Media Budget (`N-1,N,N+1`, `revokeObjectURL`, watermark, peak heap < 30MB)
2. Field-Level PDPA Masking & Audit (mask ตาม RBAC/ABAC, unmask มีเหตุผล + หมดอายุ 30s + append-only audit + traceId + SHA-256 digest)
3. Core Web Vitals & Bundle Budget (`LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`, Client Shell first load JS < 180KB gzip)
4. Tenant Isolation & Secret Hygiene (สลับ tenant แยก state/cache; ไม่มี token/PII ดิบใน localStorage/IndexedDB)

---

## 3. Automated Gate Commands

```bash
# Static / contract verification (รวม Phase 169–172)
node node_modules/tsx/dist/cli.mjs scripts/verify-all.ts

# Lighthouse CI budgets (LCP/CLS/INP/bundle)
pnpm exec lhci autorun --config=.lighthouserc.json

# Playwright gate specs
pnpm exec playwright test tests/pwa/gate1-install-offline.spec.ts --reporter=json
pnpm exec playwright test tests/pwa/gate2-responsive-parity.spec.ts
pnpm exec playwright test tests/pwa/gate3-ssot-zero-stale-finance.spec.ts
pnpm exec playwright test tests/pwa/gate4-notifications-interactions.spec.ts
pnpm exec playwright test tests/pwa/gate5-reader-memory.spec.ts
```

---

## 4. Rollout Plan หลังผ่าน 100/100

1. **Canary 5% (Tenant Sandbox / Internal) — 2 ชั่วโมง**
   - เฝ้าดู: `traceId` error rate, SW activation, Push opt-in, `HR-06 ±5%` slip queue
   - Rollback ทันทีหาก: P0, P1, Circuit Breaker Open
2. **Progressive 25%**
   - เฝ้าดู: Web Vitals, DLQ/R2 telemetry, Audit Log
   - Rollback ทันทีหาก: P0/P1/Circuit Breaker Open/Stale finance cache
3. **Progressive 50%**
   - เฝ้าดู: Web Vitals, DLQ/R2 telemetry, Audit Log, Push delivery
4. **Full 100%**
   - เฝ้าดูต่อเนื่องตาม Runbook

### Rollback Procedure

- ปิด Traffic ที่ Reverse Proxy / Feature Flag กลับไปเวอร์ชันก่อนหน้า
- ล้าง SW Cache ตาม Tenant (`PURGE_PWA_CACHES` / cache prefix ต่อ tenant)
- ตรวจว่า `DELETE /api/notifications/subscriptions/current` ถูกเรียกสำหรับ user ที่ออกจากระบบระหว่าง rollback
- บันทึก Incident + `traceId` + Artifact Digest ใน Release Ticket

---

## 5. Sign-Off Record

| Role | Name | Signature | Date | Notes |
| --- | --- | --- | --- | --- |
| Mobile/PWA Lead | | | | Gate 1 |
| UI/UX Lead | | | | Gate 2 |
| Staff Frontend + FinOps | | | | Gate 3 |
| Product/Platform Eng | | | | Gate 4 |
| SecOps + Perf Eng | | | | Gate 5 |
| Release Commander | | | | Final 100/100 approval |

**Evidence Digest (SHA-256):** `________________________________`
**Run `traceId`:** `________________________________`
**Commit SHA:** `________________________________`
