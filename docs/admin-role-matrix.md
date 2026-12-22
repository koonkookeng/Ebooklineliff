# Admin Role Matrix (generated)

> SSOT Phase 143. **Status: CONFIRMED by the business owner (2026-12-22).**
> Generated from controller metadata by `scripts/ops/admin-role-matrix.ts`;
> do not edit by hand. Regenerate: `node node_modules/tsx/dist/cli.mjs scripts/ops/admin-role-matrix.ts`.
> Changes require the business owner to update the decorators, then regenerate this file.

Default console allow-list: SUPER_ADMIN, FINANCE_ADMIN, SUPPORT_STAFF.
Guards always run in order `JwtAuthGuard` → `AdminRbacGuard` (Phase 138).

| Route | Controller | Class roles | Method overrides |
|---|---|---|---|
| `/admin/analytics` | `apps/backend/src/modules/analytics/controllers/executive-analytics.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN | — |
| `/admin/audit` | `apps/backend/src/modules/audit-log/presentation/audit-log.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN | — |
| `/admin/catalog` | `apps/backend/src/modules/catalog/presentation/rest/catalog-admin.controller.ts` | SUPER_ADMIN, SUPPORT_STAFF | — |
| `/admin/chaos` | `apps/backend/src/modules/chaos/chaos.controller.ts` | SUPER_ADMIN | — |
| `/admin/disputes` | `apps/backend/src/modules/dispute/dispute-admin.controller.ts` | SUPER_ADMIN, SUPPORT_STAFF, FINANCE_ADMIN | — |
| `/admin/finance/receiving-banks` | `apps/backend/src/modules/bank-account/receiving-bank.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN | — |
| `/admin/finance/slips` | `apps/backend/src/modules/payment/approval/slip-audit.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN | — |
| `/admin/kyc` | `apps/backend/src/modules/kyc/controllers/kyc-admin.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN, SUPPORT_STAFF | — |
| `/admin/kyc111` | `apps/backend/src/modules/kyc/controllers/kyc-queue.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN, SUPPORT_STAFF | — |
| `/admin/moderation` | `apps/backend/src/modules/moderation/controllers/moderation-admin.controller.ts` | SUPER_ADMIN, SUPPORT_STAFF | — |
| `/admin/notifications` | `apps/backend/src/modules/line-service-message/webhooks/admin-notifications.controller.ts` | SUPER_ADMIN, SUPPORT_STAFF | — |
| `/admin/reconciliation` | `apps/backend/src/modules/reconciliation/controllers/manual-override.controller.ts` | SUPER_ADMIN, FINANCE_ADMIN | — |
| `/admin/storage` | `apps/backend/src/modules/storage/controllers/storage-admin.controller.ts` | SUPER_ADMIN, SUPPORT_STAFF | — |
| `/admin/users` | `apps/backend/src/modules/admin/user-management/controllers/admin-user-rest.controller.ts` | default (SUPER_ADMIN, FINANCE_ADMIN, SUPPORT_STAFF) | POST :userId/kyc/reject: SUPER_ADMIN, SUPPORT_STAFF<br>POST :userId/wallet/adjust: SUPER_ADMIN, SUPPORT_STAFF<br>POST impersonate: SUPER_ADMIN, FINANCE_ADMIN<br>POST impersonate/resolve: SUPER_ADMIN |
| `/super-admin/tenants` | `apps/backend/src/modules/tenant-orchestration/controllers/tenant-orchestration.controller.ts` | SUPER_ADMIN | — |

## Sign-off

| Surface group | Business owner | Confirmed roles | Date |
|---|---|---|---|
| Catalog / content | Business owner | as generated | 2026-12-22 |
| KYC / moderation | Business owner | as generated | 2026-12-22 |
| Finance / payouts / reconciliation | Business owner | as generated | 2026-12-22 |
| Analytics / audit | Business owner | as generated | 2026-12-22 |
| Chaos / storage / notifications | Business owner | as generated | 2026-12-22 |
