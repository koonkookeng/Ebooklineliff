# scripts/legacy/ — archived phase verifiers

These are the original `verify-phaseNNN.ts` self-checking loops (phases 000–011)
kept for history and manual deep checks. They are **not** part of CI.

Why archived instead of deleted:
- they still encode useful integration gates that the contract suites do not run
  on every pass (docker compose config, `prisma validate`, AES-GCM round-trip,
  triple contract loops with regression chains);
- they reference phases that are long complete, so they are not the primary gate
  anymore: `pnpm verify:all` runs every `scripts/test-phase*-contracts.ts` suite.

Run one manually from the repository root:

```bash
pnpm verify:phase000
# or
node node_modules/tsx/dist/cli.mjs scripts/legacy/verify-phase009.ts
```

Paths inside these scripts are relative to the repository root, and relative
imports were rewritten for the extra directory level. New verification work
belongs in `scripts/test-phaseNNN-contracts.ts`, not here.
