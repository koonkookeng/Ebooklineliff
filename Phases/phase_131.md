<!-- SSOT: Phases/phase_131.md (retrospective record; implementation already merged) -->
# **Atomic Phase 131: Hybrid Web Identity & Admin Bootstrap (LINE / Google OIDC / Email Magic Link + QR)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-131-WEBAUTH
* **PHASE_NAME:** Hybrid Web Identity, OAuth/OIDC, Email Magic Link and Admin Bootstrap
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ให้ผู้ใช้เข้าใช้งานได้ทั้งจาก LINE MINI App/LIFF และเว็บเบราว์เซอร์ โดยมี identity model เดียว รองรับ LINE Web OAuth, Google OIDC, email magic link และ QR login พร้อมเครื่องมือ bootstrap แอดมินคนแรก
* **RELATED SSOT:** `EbooklineliffV2.md` §LINE Auth + Web SSO, `schema.md`

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
packages/shared/src/schemas/web-auth.schema.ts
apps/backend/src/modules/auth/**          # web-auth, oauth exchange, adapters, session
apps/frontend/app/api/auth/**             # start, callback, email, refresh, me, logout
apps/frontend/app/login/**
scripts/bootstrap-admin.ts
```

**OUT_OF_SCOPE**
* การแก้ business logic ของร้านค้า/การชำระเงิน
* การเปลี่ยน Prisma schema ที่ไม่เกี่ยวกับ Account/Session ของ auth
* การเก็บ secret ใน client bundle

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Web identity across browsers and LINE

  Scenario: LINE web sign-in
    Given a visitor opens /login on a browser
    When they choose "Continue with LINE"
    Then the BFF redirects to LINE authorize with PKCE S256, state and nonce
    And the client secret is never sent to the browser
    And the callback exchanges the code and provisions User + Account + session

  Scenario: Replayed authorization response
    Given a callback already consumed its state record
    When the same code/state is submitted again
    Then the state lookup (GETDEL) returns nothing
    And the request is rejected without creating another session

  Scenario: Google sign-in keeps verified email
    Given Google returns an id_token with email_verified=true
    Then the provisioned WebIdentity keeps the verified email

  Scenario: Email magic link
    Given a user enters an email
    When the link is requested
    Then a single-use token with a short TTL is stored
    And verifying the token creates a session and redirects to a sanitised next path

  Scenario: Open redirect attempt
    Given next=https://evil.example or a control-character payload
    Then sanitizeNextPath falls back to a same-origin path
```

## **4. SSOT Contracts (`web-auth.schema.ts`)**

* `WebAuthStartInputSchema` — provider, tenant, redirectUri
* `WebAuthCallbackInputSchema` — code, state (เข้มงวดความยาว/ค่าว่าง)
* Magic-link schemas — email normalisation + token length
* `OAuthStateRecordSchema` — state record ที่เก็บฝั่ง server (single-use)
* `sanitizeNextPath` — ยอมเฉพาะ same-origin path, ปฏิเสธ escape/control characters
* PKCE S256 ถูกทดสอบกับ test vector ของ RFC 7636

## **5. Backend Design (DDD)**

| Layer | หน้าที่ |
|---|---|
| Domain | WebIdentity, state record, PKCE challenge |
| Application | `WebAuthService` orchestrate start/callback, provision user |
| Infrastructure | LINE/Google OAuth adapters, code exchange, email sender |
| Presentation | REST/BFF endpoints และ session cookie |

**Session rules**
* Cookie `__Host-next-auth.session-token`, `HttpOnly`, `SameSite=Lax`, `Secure` บน HTTPS
* LINE ID token → ตรวจ `aud`/signature ที่ backend → email ถือเป็น unverified
* Google id_token → เคารพ `email_verified`
* Token endpoint ล้มเหลว → error code `OAUTH_CODE_EXCHANGE_FAILED` (ไม่กลืน error)

## **6. Frontend / BFF**

Routes ที่ลงทะเบียนใน `apps/frontend/app/api/auth/`:
`start`, `callback/[provider]`, `email/start`, `email/verify`, `refresh`, `me`, `logout`

* `/login` แสดง LINE / Google / Email และ QR option
* `next` path ถูก sanitise ทั้งฝั่ง frontend และ backend
* Callback URL ที่ต้องลงทะเบียน: `https://<origin>/api/auth/callback/line|google`

## **7. Admin Bootstrap**

`scripts/bootstrap-admin.ts`
* `parseBootstrapArgs` — normalise email, รองรับ env fallback `ADMIN_LINE_USER_ID`, `ADMIN_EMAIL`, `ADMIN_DISPLAY_NAME`
* ปฏิเสธ input ที่ผิดรูป และมี `--help`
* `mintDevToken` สร้าง JWT 3 ส่วนที่ตรวจสอบได้สำหรับ dev เท่านั้น

## **8. Security & Compliance**

* ไม่ log ID token / access token / client secret
* State ใช้ครั้งเดียว (Redis GETDEL) กัน replay และ CSRF
* PKCE S256 ทุก OAuth flow
* Allowlist redirect URI และ same-origin `next`
* PDPA: เก็บเฉพาะ identity ที่จำเป็น; email ของ LINE เป็น unverified

## **9. Verification**

| Suite | ผล |
|---|---|
| `scripts/test-phase131-contracts.ts` | ผ่าน (sanitizeNextPath, bootstrap args/help, dev JWT) |
| `scripts/test-phase131-web-auth-contracts.ts` | ผ่าน (schemas, PKCE vector, authorize URLs, code exchange, state single-use, session provisioning) |
| Backend/Frontend typecheck | ผ่าน |

## **10. Gatekeepers**

* [x] SSOT schema sync
* [x] Zero type violations
* [x] UI 5 states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR)
* [x] Security: PKCE, state, no secret in client
* [x] LIFF memory path untouched
* [x] No new heavy dependency
* [x] Docs/memory record

## **11. Definition of Done**

* LINE/Google/Email/QR sign-in ใช้ session contract เดียว
* Replay และ open redirect ถูกทดสอบและกันได้
* Admin คนแรกถูก bootstrap ได้โดยไม่ฝัง secret ในโค้ด

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (reviewed in pass 4; web-auth contract suite 31 → 32 groups)
* **IN_SCOPE_FILES:** OAuth/OIDC (LINE/Google), email magic link, QR handoff, admin bootstrap, PKCE/state/nonce, Account-first provisioning, `apps/frontend/lib/auth-cookies.ts` and auth BFF routes, backend web-auth controller/service, shared `web-auth.schema.ts` — present as real implementation.
* **FIXES:** **F-016** narrowed/fixed for the primary path: the `/api/graphql` BFF now translates the HttpOnly `__Host-` session cookie into `Authorization: Bearer` via the new `bearerFromCookie` helper (Fastify has no Cookie parser). Remaining cookie-forwarding proxies are documented in the finding.
* **OPEN:** **F-016** stays open for the remaining BFF proxies (raw cookie forwarded to JWT-guarded backend routes), and **F-019** (unauthenticated logout by body `sessionId`) with the auth-wiring follow-up.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase131-web-auth-contracts.ts` 31 → 32 groups (cookie→Bearer bridge), `scripts/test-phase131-contracts.ts` 5 checks; 3× pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
