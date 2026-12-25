# Main Templates — 3 Persona Frontends

Status before this change: **not complete** — a single generic `MainTemplate`
(mixed nav, missing default export, used by only 10 pages) existed; client
routes had no unified shell and duplicate mock pages shadowed
`/admin/analytics`, `/admin/reconciliation`, `/admin/kyc` (no default export).

## Templates (SSOT: `apps/frontend/components/main-template/`)

| Persona | Component | Pattern reference | Shell |
|---|---|---|---|
| Client / Member / Learner | `ClientMainTemplate` | Amazon/Kindle storefront + Udemy mobile | Mobile-first: top bar + sticky bottom bar (safe-area, 56px targets); ≥1024px sidebar multi-column workspace |
| Creator / Instructor / Seller | `CreatorMainTemplate` | Shopify Seller Center + Teachable Studio | Desktop-first sidebar, Global Tenant Switcher, Media/Chunk Queue + Ledger/WHT quick pills |
| Admin / Super Admin / Tenant HQ | `AdminMainTemplate` | Stripe Dashboard / enterprise HQ console | Dark sidebar, Tenant Context Switcher, SLA 99.9%+ + Circuit Breaker pills, HQ KPI strip on `/admin` (clearing, slip-review, dispute/HR-06, KYC queue + funnel/storage telemetry) |

`PersonaMainTemplate` selects the shell by URL (`personaRouteOwner`), so the
same 92-route set serves web portal and LINE Mini App. Route groups
`(liff)/(web)/(dashboard)/(admin)/(creator)/(studio)` stay hidden in URLs.
`/merchant/*` keeps its existing `DashboardShell`/`MerchantSidebar` creator
shell (no nested sidebar). Immersive routes render bare:
reader, player, course lesson, quiz, ai-chat, live, preview, builder,
checkout, verify, login/signup/auth.

Wiring: group `layout.tsx` files wrap children in `PersonaMainTemplate`;
`(liff)`/`(web)` layouts wrap inside their platform shells. The old
`MainTemplate` is now a header-only compatibility shim (fixes the missing
default export; nav is owned by the layout shell).

## Auth per persona (already present, verified)

- Client: `/login/client`, `/signup/client` → home `/storefront`
- Creator: `/login/creator`, `/signup/creator` → home `/merchant`
- Admin: `/login/admin`, `/signup/admin` → home `/admin`
- Shared: `/login`, `/auth/qr-login`, `/scan-login`, `/consent`
- RBAC/ABAC gate in `apps/frontend/middleware.ts` + 6 context headers
  (`X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`,
  `X-Idempotency-Key`) via `lib/personas.ts` / `lib/context-headers.ts`.

## Route coverage

92-route inventory verified present (96 unique page routes incl. `/`,
`/login/[persona]`, `/signup/[persona]`, `/admin`); zero duplicates after
removing the three mock `(admin)` duplicates that shadowed real pages.
Nav SSOT: `PERSONA_DEFINITIONS` in `apps/frontend/lib/personas.ts`
(Client 49 · Creator 20 · Admin 23 incl. HQ governance over all routes).
