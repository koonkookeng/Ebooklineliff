# ADR-163 — Anti-Sharing Device Limit & Per-Shell CSP

- Status: Accepted
- Phase: PHASE-163-SEC
- Date: 2026-12-23
- Extends: ADR-028 (CSP), ADR-118 (immutable audit), ADR-119 (device binding), ADR-129 (LINE/PDPA)

## Context
The security layer already had a bitwise RBAC/ABAC evaluator, audited PII
masking, a hash-chained audit log, forensic watermarking, canvas shuffling,
PDPA consent/DSR and the KYC queue. Two gaps remained:

1. `deviceLimit` and `withinDeviceLimit()` existed in the contract, but the
   offline-license issuer never enforced them: a user could bind unlimited
   devices to one account.
2. The CSP was identical for LINE and Web pages, so every Web page could be
   framed by `*.line.me` even when it never runs inside LINE.

## Decision
- **Device limit at issuance.** `OfflineLicenseService.issueLicense()` counts
  active (non-revoked, unexpired) licenses for the user/product. A new device is
  rejected with `DEVICE_LIMIT` when the plan limit (2) is reached; a known
  device may re-issue. The check degrades gracefully when the table port has no
  `findMany` (older test doubles), while Prisma always provides it.
- **Per-shell `frame-ancestors`.** Both CSP builders take `liffFramed`
  (default `true` to preserve existing behaviour). The Next middleware sets it
  from the LINE user agent (`Line/` or `LIFF/`), so only a request actually
  running inside LINE may be framed by LINE. Byte parity between the edge copy
  and `@repo/shared` is still enforced by the Phase 028 parity test, which now
  includes a `liffFramed: false` case.
- No schema change: the device rows and the audit trail already exist.

## Consequences
- Account sharing across many devices is blocked at the license boundary, with
  a clear error the UI can show.
- Web pages regain a stricter clickjacking posture; LIFF keeps working.
- A per-user custom device limit would require reading it from the plan/subscription
  record (a later migration); the contract default is used now.

## Alternatives to consider
- **Revoking the oldest device automatically:** rejected for now (silent data
  loss for the user); an explicit error plus support override is safer.
- **Keeping the global CSP:** rejected (over-permissive for the whole Web App).
