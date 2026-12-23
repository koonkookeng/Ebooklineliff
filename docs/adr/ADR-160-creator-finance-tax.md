# ADR-160 — Creator Settlement & Withholding Tax

- Status: Accepted
- Phase: PHASE-160-FIN
- Date: 2026-12-23
- Extends: ADR-082 (3% withholding + 50 Tawi), ADR-114 (clearinghouse)

## Context
The tax module already withholds 3% and generates 50-Tawi PDFs, and the
commission engine splits revenue. But the settlement formula was scattered
(backend tax calculator, commission calculator, frontend ledger) and the
corporate 5% rate in the V2 specification was not implemented: `payerType` was
accepted and then ignored.

## Decision
- **One settlement contract.** `packages/shared/src/schemas/tax-contract.ts`
  now owns `WITHHOLDING_TAX_RATE`, `WithholdingTaxRateEnum`,
  `SettlementBreakdownSchema`, `withholdingTaxRate()` and
  `calculateSettlementBreakdown()` (gross → creator share → platform fee →
  WHT → affiliate → net, 2-decimal half-up).
- **3% / 5% / 0%.** Individual 3%, juristic person 5%, exempt 0%. Exemption wins
  over payer type.
- **Backward-compatible.** `calculate3PercentWithholding()` keeps its signature
  and the Phase 082 vector (10000 → 300/9700); it now delegates to the same rate
  table so there is still one tax-math source.
- **Affiliate share** is deducted after WHT and may never exceed the creator's
  after-tax amount (throws instead of producing a negative payout).
- **No schema change.** Settlement output is computed and validated in memory;
  persistence stays in the existing ledger/payout tables.

## Consequences
- Frontend, backend and PDF generation compute the same numbers.
- Corporate creators get the rate required by the specification; the `whtRate`
  enum is recorded on the breakdown for audit.
- Any future rate change (law change) is a one-line edit in the shared table.
- Persisting `whtRate` per ledger row would need a later migration.

## Alternatives considered
- **Keeping 3% for everyone:** rejected — contradicts the V2 specification and
  silently misstates corporate withholding.
- **A second settlement helper in the backend:** rejected (zero-redundant policy;
  the backend already imports from `@repo/shared`).
