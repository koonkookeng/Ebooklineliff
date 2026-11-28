# Review-Phase Protocol (phases 000–130)

This file is the operating contract for the automated senior-review loop. One
heartbeat = at most one phase. State lives in `.opencode/review-loop.json`
(local, untracked); durable results live in `memory.md` and git history.

## Heartbeat handling

1. Read `.opencode/review-loop.json`.
2. If `status === "in_progress"` and `updatedAt` is newer than 25 minutes,
   reply `skip (phase N in progress)` and stop. Do not start another phase.
3. If `status === "in_progress"` and `updatedAt` is older than 25 minutes, the
   previous worker died: reclaim the same phase, set `updatedAt` to now.
4. If `status === "idle"`, claim `phase` as the next phase to review and set
   `status = "in_progress"` with a fresh `updatedAt` before doing any work.
5. Phase order is strictly ascending from 000 to 130. No phase is skipped.

## Per-phase review cycle

1. **Context** — read `agent.md`, `skill.md`, `.rule`, `index.md`, `context.md`,
   `memory.md`, `filefolder.md`, `schema.md`; take SSOT from
   `packages/db/prisma/schema.prisma` and `packages/shared/src/schemas/*.ts`.
2. **Spec** — read `Phases/phase_NNN.md`. Map legacy paths using `context.md`:
   `src/backend/**` → `apps/backend/src/**`, `src/frontend/**` →
   `apps/frontend/**`, `src/shared/**` → `packages/shared/src/**`,
   `src/database/prisma/**` → `packages/db/prisma/**`.
3. **Inventory** — list every IN_SCOPE path; confirm it exists and holds a real
   implementation, not an empty scaffold. Note deliberate inventory drift
   (alias re-exports, code-first GraphQL SDL) instead of creating dead files.
4. **Line-by-line review** — check:
   - SSOT parity (Prisma ↔ Zod ↔ GraphQL ↔ REST ↔ UI),
   - five UI states, tenant isolation, idempotency, atomic transactions,
   - timing-safe HMAC, PII masking, no secret/PII logging, no CSRF/CSP
     downgrade, fail-open vs fail-closed exactly as the spec requires,
   - budgets: LIFF RAM < 30MB, slip verify < 1s, R2 egress = 0,
   - strict TypeScript (no `any` leak, no unused GQL class), no new deps.
5. **Rewrite** — only real gaps. Surgical diffs; no speculative abstraction.
   If a contract is missing, extend `scripts/test-phaseNNN-contracts.ts`.
6. **Verify 3 consecutive rounds**, all must pass:
   - `node node_modules/tsx/dist/cli.mjs scripts/test-phaseNNN-contracts.ts`
   - the previous two phases' contract scripts (regressions),
   - `prisma validate` when the schema was touched,
   - backend + frontend typecheck via `node node_modules/typescript/bin/tsc --noEmit -p ...`,
   - `node node_modules/tsx/dist/cli.mjs scripts/check-bundle-size.ts`.
   `pnpm exec` is unreliable in this workspace (stale WSL `.bin` shims); call
   the packages directly with `node` as shown.
7. **Record** — append one line to `memory.md`:
   `- Phase NNN REVIEW (senior rewrite pass|verification-only, no rewrite needed): ... Verified: 100/100 x3 (...) ... Next: Phase NNN+1 review`
8. **Commit/push** — commit only files touched by this phase plus `memory.md`:
   `git add <files> memory.md && git commit -m "review(phaseNNN): <summary>" && git push origin main`.
9. **Advance** — set state `phase = N+1`, `status = "idle"`, fresh `updatedAt`,
   `lastCommit` = new short SHA.

## Completion / safety

- After phase 130 is committed and pushed, set `status = "done"` and delete the
  automation named `zene-review-heartbeat` (list → delete by id).
- Never write API keys or secrets into any file. The supplied key is used by
  the harness only; it is not part of this repository.
- Never weaken a security control to make a test pass. If a spec conflicts with
  SSOT or requires manual migration SQL, stop and report (RISK_CALL).
- `stash@{0}` ("pre-review: uncommitted CSP/CSRF/__Host relaxations preserved
  2026-11-28") is user work. Never drop, pop, or apply it without permission.
