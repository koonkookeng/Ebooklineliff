# ADR-153: Internal Slip Approval, HR-06 Amount Policy & Receiving-Bank SSOT

- **Status:** Accepted
- **Date:** 2026-12-23
- **Phase:** PHASE-153-INTERNAL-SLIP-APPROVE
- **Context:** Admin-managed receiving banks, dual-layer slip verification,
  overpaid / shortfall tolerance and grace approvals.

## Decisions

### 1. Hybrid routing (third-party primary, self-hosted fallback)

Layer 1 (EasySlip/SlipOK) is called first behind a Redis quota counter and a
circuit breaker (`CLOSED` → `OPEN` after 3 failures for 30s → `HALF_OPEN`
probe). Every failure (429, 5xx, timeout 3s, quota exhausted) fails over to the
self-hosted Layer 2 engine instead of failing the buyer. Heavy CV/OCR stays in
the Python worker; Node owns the contract, EMVCo CRC validation and scoring.

Reason: provider outages are routine and the buyer must never be blocked; the
circuit prevents burning quota while the provider is down.

### 2. HR-06 amount policy (owner directive)

- `slipAmount >= expectedAmount` → approve, record `overpaidAmount`.
- `expectedAmount * 0.95 <= slipAmount < expectedAmount` → approve, record
  `shortfallAmount` (tolerance waived).
- `slipAmount < expectedAmount * 0.95` → `REJECTED` (`HR-06`).
- Missing / unreadable amount → `REJECTED` in enforcing mode.

The per-account `maxShortfallRatio` (0–0.05) can only tighten, never loosen,
the global cap. Partial refunds are rounded to satang to avoid float drift.

### 3. Receiving-bank SSOT

Checkout QR generation, HR-04/HR-05 whitelist checks and the admin console read
the SAME `ReceivingBankAccount` rows. The plain account number is AES-256-GCM
encrypted; only `accountNumberLast4` and a peppered blind index are queryable.
Every mutation writes an immutable `BankAccountChangeAudit` row and deletes
`tenant:{tenantId}:receiving_banks` so the change is effective in <500ms.
`MASK_REVEAL` is SUPER_ADMIN-only; setting a primary account requires MFA.

### 4. Grace approval is benefit-of-the-doubt, not a bypass

Score 65–84 with zero hard rejects → `APPROVED_BY_GRACE`: entitlement unlocks
immediately, the log is flagged and a `SlipAuditQueue` row is re-verified in the
background. A risk cap or abuse history forces `REJECTED` instead.

### 5. Contract placement (RISK_CALL)

The phase brief lists `sdid-contract.ts` as writable, but `.rule` marks it
READ_ONLY. The read-only rule wins: Phase 153 contracts live in
`packages/shared/src/schemas/slip-approval.schema.ts` and are re-exported from
the shared barrel. `SlipVerificationResult` is named `SlipApprovalResult` to
avoid the Phase-012 export of the same name.

### 6. Partial unique indexes

Prisma cannot express `WHERE`-scoped unique indexes, so
`packages/db/prisma/phase153-slip-indexes.sql` is applied after `prisma db
push` (idempotent). The service transaction also enforces the same rules
(duplicate account, single primary, approved transRef), so the index is a
backstop rather than the only guard.

### 7. Replay claim precedes the money transaction

`slip:replay:{transRef|qr|phash}` keys are claimed with Redis `SETNX` before
the Prisma transaction, all-or-nothing: a lost claim becomes `HR-02` and the
keys already taken are released. Claims are kept for 30 days on approval and
released on reject or rollback. The partial unique index remains the DB
backstop, never the only guard.

### 8. Slip age is unlimited (owner amendment)

HR-07 no longer rejects. A slip that is genuine (mini QR / Thai slip layout),
matches our receiving account and bank, has not been used before and covers at
least 95% of the payable amount is accepted no matter how old it is, including
slips dated before the order. The 15-minute order window remains display/audit
metadata only. A timestamp in the future is not trusted but only costs the
5 timestamp-sanity points; it never rejects. `HR-07` stays in the enum so
historical ledger rows still parse.

### 9. AR-07 magic bytes, not just the declared MIME

Layer 0 validates the first bytes (PNG/JPEG/WebP) against the declared MIME
type. Zip/polyglot/SVG containers have no accepted signature and are rejected
before any provider quota is spent.

## Consequences

- Provider failures degrade to Layer 2 rather than blocking checkout.
- Overpayment and ≤5% shortfall no longer produce false rejects.
- Admin bank edits take effect immediately across QR generation and slip
  verification.
- A future migration must adopt the partial indexes to keep DB-level
  concurrency guarantees.
