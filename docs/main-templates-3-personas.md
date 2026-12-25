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

Design: all three shells share the Sovereign Apex dark design system of the
page trees (`dashboard.module.css` / `storefront.module.css` tokens, `#070d1a`
gradient + emerald/gold glows, `color-scheme: dark`, transparent content
gutter) so template and page melt into one surface — no white/separate layer.
Brand name in the templates is **kookoobook**.

Client hub layout (from the Sovereign Apex Ecosystem Hub reference):
- ≥1280px: 240px buyer sidebar · hub (hero + 8 category cards: bestselling
  E-Books, featured courses, bundles, tech, business, AI, new releases, free
  previews — seller badges 1P_PLATFORM/3P_BRAND/3P_CREATOR, Preview/Buy Now)
  · 300px Trust & Safety panel (Live Compliance, Slip Approval HR-06 ±5%,
  masked Receiving Bank Whitelist + Verify Bank Account).
- 1024–1279px: 64px icon-rail sidebar, 2-column hub grid, trust panel in a
  drawer via the shield button; hybrid bottom nav below 1024px.
- <1024px (LINE LIFF): safe-area header/bottom bar with cart badge, quick
  filter pills, single-column cards (44px touch targets), trust bottom sheet.
- Commercial topbar (64px): kookoobook logo, X-Locale/X-Currency/X-Country
  pills, ⌘K command search, Shell Switcher (Web Portal/LINE Mini App),
  notifications, cart with live badge from the cart store, avatar with
  X-2FA-Verified indicator.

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
