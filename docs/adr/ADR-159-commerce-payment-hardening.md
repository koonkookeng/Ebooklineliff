# ADR-159 — Payment Intent & Entitlement Grant Hardening

- Status: Accepted
- Phase: PHASE-159-COM
- Date: 2026-12-23
- Extends: ADR-012 (payment/entitlement), ADR-153 (slip approval)

## Context
The payment flow already had PromptPay QR generation, slip verification with
duplicate protection, an atomic wallet ledger and entitlement upserts. But two
pieces of the contract were missing: there was no explicit payment intent
lifecycle shared by client and server, and a grant re-run returned the same
product ids as the first run, making a replayed slip indistinguishable from a
real grant in logs and audits. The `PromptpayExpiryService` was an empty
scaffold.

## Decision
- **`PaymentIntentStateEnum`** (`payment.schema.ts`) is the single lifecycle:
  `CREATED → AWAITING_PAYMENT → VERIFYING → PAID | NEEDS_REVIEW | FAILED | REFUNDED`.
- **`EntitlementGrantResultSchema`** (`entitlement.schema.ts`) exposes
  `{ orderId, granted, skipped, idempotent }`.
- `EntitlementGrantService.grantForOrderDetailed()` checks existing rows first:
  new products are granted, existing ones are reported as skipped, and a run
  with nothing to grant is flagged `idempotent: true`. The legacy
  `grantForOrder()` keeps its exact old behaviour (upsert all, return all) so
  existing callers do not change.
- **No second money path:** the detailed method only reads/writes the same
  entitlement table and publishes the same Redis event; the atomic order +
  slip + entitlement transaction stays in the payment module.
- **`PromptpayExpiryService`** now computes expiry from the shared
  `promptPayExpiry()` (15 minutes) and answers `remainingMs()` / `isExpired()`
  with fail-closed handling for invalid timestamps.

## Consequences
- A replayed slip is auditable (`idempotent: true`, skipped products) without
  breaking current callers.
- Client and server can agree on the payment state machine.
- Expiry logic has one source (shared) and no duplicate 15-minute constants.
- Persisting the intent state per order would need a migration, so it is left
  to a later phase; the enum is ready for it.

## Alternatives considered
- **Changing `grantForOrder()` to return the new shape:** rejected (breaking
  change across wallet, gift, group-buy, B2B and slip verification callers).
- **Client-side expiry calculation:** rejected (clock skew, two sources).
