# Audit Chain Drill Report (2026-12-22)

> Phase 145 §11.14 item 6. Real infrastructure: PostgreSQL 16 (`ebook-postgres`,
> scratch database `drill_audit`) + Redis 7.4 (`ebook-redis`, standalone), the
> real `AuditLogService`, `AuditLogRepository`, `CryptoSignerEngine` and the
> Redis append lock. Not a mock drill.

## Procedure (`scripts/ops/audit-chain-drill.ts`)

1. Truncate the scratch audit chain, upsert the drill admin user.
2. Append 3 hash-linked audit events through the production service.
3. `verifyChain` → must be valid.
4. Tamper `payloadAfterJson` of the first block directly in the database.
5. `verifyChain` → must fail and flag the tampered block.

## Result

```
[audit-drill] appended 3 chained events
[audit-drill] clean verify: valid=true checked=3
[audit-drill] tampered payloadAfter of the first block
[audit-drill] tampered verify: valid=false brokenAt=1 flagged=1
[audit-drill] rows=3 elapsedMs=793
[audit-drill] PASS: append -> verify -> tamper -> detected
```

## Real bugs found and fixed

The drill failed twice against the real database before passing, exposing two
defects that unit tests with in-memory mocks could not see:

1. **Unpersisted hash timestamp.** `append()` hashed `new Date().toISOString()`
   but never wrote it; `verifyChain()` replays with the DB `createdAt`
   (`now()`), which differs by milliseconds on a real insert → every chain
   failed. Fixed by persisting `createdAt: new Date(timestamp)` with the block.
2. **Key-order-dependent hash.** `auditBlockHash` used raw
   `JSON.stringify`, but PostgreSQL JSONB reorders object keys on read, so a
   round-tripped payload hashed differently. Fixed with a recursive
   canonical serializer (sorted keys; top-level null keeps the legacy `{}`).

`previousHash` linkage and the HMAC signature were correct throughout
(diagnosed per-row: `link=true hash=false sig=true`).

> Note: rows hashed before the canonical fix would no longer verify. There is
> no production data yet (pre-go-live), so the chain starts fresh; if a legacy
> chain must survive, verify should accept both forms (documented follow-up).

## Not covered

- Alert delivery (LINE Flex / `audit.tamper` stream consumers) was not asserted
  end-to-end; the checker's alert path is covered by its own contracts.
- On-call rotation confirmation is an organisational task, not code.
