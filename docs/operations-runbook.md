# Operations Runbook & Incident Response

> SSOT Phase 140 §11.14. Scope: the production surface of Ebooklineliff
> (NestJS API in k8s, Next.js LIFF/Web frontend, Cloudflare Worker edge,
> PostgreSQL primary/replicas, Redis cluster, Cloudflare R2 vault).
> This runbook is the on-call contract: if a step needs a secret, it comes
> from the secret manager, never from this document.

## 1. Ownership & escalation

| Role | Owns | Escalate to |
|---|---|---|
| On-call engineer (rotation) | first response, triage, mitigation | Platform lead |
| Platform lead | infra/DB/edge decisions, DR execution | CTO |
| Security owner | data exposure, key rotation, PDPA | Legal / DPO |
| Finance owner | payout, reconciliation, escrow | CFO |

Escalation ladder: on-call → platform lead (15 min no progress on SEV1) →
CTO (30 min) → security/legal (any suspected data exposure, immediately).

Rotation template: `docs/on-call-rotation.md` (roles, weekly schedule,
handoff checklist, access checklist, no PII in repo).

## 2. Severity matrix

| Level | Definition | Examples | Ack | Update cadence |
|---|---|---|---|---|
| SEV1 | full outage or money/data loss | API down for all users, DB primary lost, duplicate entitlement grants, data leak | 5 min | every 15 min |
| SEV2 | major feature degraded | slip verification down, HLS playback failing, checkout errors >5% | 15 min | every 30 min |
| SEV3 | partial/limited impact | one tenant misconfigured, admin console errors, search stale | 1 h | daily |
| SEV4 | low impact / cosmetic | UI glitch, non-critical log noise | next business day | weekly |

When in doubt, declare one level higher.

## 3. Signals & dashboards

- **Liveness:** `GET /api/v1/healthz/live` (no deps, instant).
- **Readiness:** `GET /api/v1/healthz/readiness` (db + redis + r2; HTTP 503 on `CRITICAL_FAILURE`, `DEGRADED` stays 200).
- **Legacy health:** `GET /api/v1/health`.
- **Edge worker:** `GET /health` (200 always) and `GET /ready` (503 until `API_ORIGIN` is set).
- **Metrics/traces:** OpenTelemetry collector → Grafana; errors → Sentry.
- **Infra alerts stream:** `stream:infra-alerts` (Redis) from the edge balancer.
- **Payment/audit:** order/payment status streams + immutable audit chain (ADR-118).

## 4. Incident lifecycle

1. **Declare** in the incident channel with severity and affected tenants.
2. **Triage** using §3 signals; record the first failing gate.
3. **Mitigate first, fix later** (rollback, failover, feature off).
4. **Resolve** when signals are green for 15 minutes.
5. **Postmortem** within 48 h for SEV1/SEV2 (§9 template).

## 5. Playbooks

### 5.1 API unavailable / pods crash-looping

```bash
kubectl -n production get pods -l app=omnichannel-api
kubectl -n production logs deploy/api-green --tail=200
kubectl -n production rollout status deploy/api-green --timeout=60s
```

- If readiness fails: check PostgreSQL and Redis reachability first (§5.3/§5.4).
- If the new release is bad: roll back (§5.2).
- Manifests live in `apps/backend/src/infra/k8s/`:
  `apps/backend/src/infra/k8s/backend-deployment.yaml`,
  `apps/backend/src/infra/k8s/backend-service-ingress.yaml`,
  `apps/backend/src/infra/k8s/backend-hpa.yaml`,
  `apps/backend/src/infra/k8s/backend-pdb.yaml`,
  `apps/backend/src/infra/k8s/backend-network-policy.yaml`.
- Network egress blocked? Check `backend-network-policy.yaml` allow-list
  (DNS 53, PG 5432, Redis 6379, HTTPS 443).

### 5.2 Blue/green rollback (fast, no rebuild)

Cutover is the Service selector; rollback is flipping it back:

```bash
kubectl -n production get svc api-live -o jsonpath='{.spec.selector}'
kubectl -n production patch svc api-live -p '{"spec":{"selector":{"app":"omnichannel-api","slot":"blue"}}}'
```

Verify `/api/v1/healthz/readiness` through the ingress after the flip.
Sessions survive (state is in Redis, not pods).

### 5.3 Database outage / DR failover

Prereqs: `PG_REPL_PASSWORD`, reachable standby, optional Cloudflare DNS vars.
Script: `apps/backend/src/infra/scripts/dr-failover.sh` (RTO target < 5 min).

```bash
PRIMARY_DB_HOST=<primary> STANDBY_DB_HOST=<standby> \
PG_REPL_PASSWORD=... bash apps/backend/src/infra/scripts/dr-failover.sh
```

- Script aborts if the primary answers (`pg_isready`).
- It promotes the standby, optionally reroutes Cloudflare DNS, flushes Redis
  entitlements cache, and broadcasts a LINE admin alert.
- After promotion: verify readiness, then reconcile payment/outbox rows
  before resuming writes.

### 5.4 PITR restore from the R2 vault

Backups: `apps/backend/src/infra/scripts/backup-r2-vault.sh` archives WAL every
60 s (RPO < 60 s) under `r2://${R2_VAULT_BUCKET}/${R2_VAULT_PREFIX}/`.

1. Stop writes (scale API to zero or enable maintenance mode).
2. Restore the latest base backup into a fresh PostgreSQL instance.
3. Replay WAL from R2 (`aws s3 cp` or `wrangler r2 object get`) through the
   target `recovery_target_time`.
4. Validate with `prisma validate` + row counts + audit-chain probe.
5. Repoint `DATABASE_URL`, scale the API back, and reconcile outbox/streams.

Drill quarterly on staging; record RTO/RPO actuals.

Automated drill (real Docker infra): `scripts/ops/db-restore-drill.sh` dumps the
source database, restores into a throwaway pgvector container and compares an
exact per-table row fingerprint. Latest evidence:
`docs/dr-drill-2026-12-22.md` — measured RTO **109 s** (target 300 s),
275/275 tables and identical row counts. WAL replay/PITR and standby promotion
are still unmeasured (need the real R2 vault and a standby pair).

### 5.5 Redis degraded

- Webhook/session/entitlement checks fail-open where designed, but the app
  expects a **cluster** in production (`REDIS_MODE` default `cluster`).
- Check `redis-cli -c cluster info` / slot coverage (16,384 slots).
- `CLUSTERDOWN`: if a majority of masters are lost, restore from a snapshot
  and restart the cluster; never run production on a single node.
- Local dev only: `REDIS_MODE=standalone`.

### 5.6 R2 / media delivery

- Symptom: reader chunks or HLS segments 404/timeout.
- Verify bucket access with the configured `R2_*` keys; check the edge
  gatekeeper (`hls-auth-gatekeeper`) for `INVALID_OR_EXPIRED_HLS_TOKEN`.
- Zero egress means cost is not the emergency; serving is. Fall back to the
  Redis edge chunk cache while R2 recovers.
- Transport drill (real S3-compatible Docker server): `scripts/ops/r2-signed-url-drill.ts`
  → latest evidence `docs/r2-signed-url-drill-2026-12-22.md` (signed PUT/GET +
  presigned GET/PUT, 157 ms).

### 5.7 Payment & slip verification

| Symptom | First action |
|---|---|
| EasySlip timeouts | Circuit opens (ADR-122); orders stay `PENDING_SLIP`; retry queue drains automatically. Do not mark paid manually without bank evidence. |
| Duplicate slip (`SLIP_ALREADY_USED`) | Expected anti-replay. Investigate only if the buyer claims a fresh transfer. |
| Underpaid | Keep `FAILED`; ask the buyer to top up. Never grant entitlement. |
| Overpaid | Grant + refund the difference through the payout lane. |
| Slip provider down long | Manual audit queue: verify with the bank statement; maker-checker override (ADR-115), never single-approval above the threshold. |

### 5.8 Security incident

1. Contain: revoke sessions (`RevocationBlacklist`), rotate the affected key.
2. Rotate: set the new secret and keep the old one in `JWT_SECRET_PREV`
   during the rotation window; HMAC keys (audit, impersonation, HLS,
   webhook) rotate per owner.
3. Assess exposure from audit logs (never copy PII into the ticket).
4. If personal data was exposed, notify the DPO; PDPA requires notification
   without undue delay and within 72 h where applicable.
5. Postmortem + preventive control.

## 6. Secret rotation

| Secret | Rotation |
|---|---|
| `JWT_SECRET` | new value → keep old in `JWT_SECRET_PREV` → redeploy → drop old after max token TTL |
| `AUDIT_HMAC_SECRET` | rotate with chain checkpoint; verify with the audit verifier |
| `IMPERSONATION_HMAC_SECRET` | rotate; old tickets expire naturally |
| `R2_ACCESS_KEY_ID/SECRET` | create new key in Cloudflare → deploy → revoke old |
| `LINE_CHANNEL_SECRET/ACCESS_TOKEN` | rotate in LINE console → deploy → verify webhook signature |
| `EASYSLIP_API_KEY` | rotate at provider → deploy |

## 7. Error codes quick reference

| Code | Meaning |
|---|---|
| `EDGE_ORIGIN_UNCONFIGURED` | Worker has no `API_ORIGIN` (503) |
| `EDGE_UPSTREAM_UNAVAILABLE` | all origins 5xx/network failed (502) |
| `EDGE_UPSTREAM_TIMEOUT` | per-attempt/total budget exceeded (502) |
| `SLIP_ALREADY_USED` | duplicate slip replay blocked |
| `OUT_OF_STOCK` | inventory lock failed at checkout |
| `PREVIEW_LIMIT_EXCEEDED` | free preview page/time cap hit |

## 8. Communication templates

**Internal (SEV1):**
> [SEV1] <component> down since <time UTC>. Impact: <users/tenants>.
> Mitigation: <action>. Owner: <name>. Next update: <time>.

**Customer:**
> ขณะนี้ระบบบางส่วนไม่พร้อมใช้งาน เรากำลังแก้ไขอย่างเร่งด่วน
> ข้อมูลการชำระเงินของคุณปลอดภัย ไม่ต้องชำระซ้ำ หากมีสลิปที่ผ่านแล้ว
> สิทธิ์การใช้งานจะไม่หายไป

## 9. Postmortem template

- Summary (1 paragraph) / severity / duration / customer impact.
- Timeline (UTC) of detection, actions, resolution.
- Root cause (5 whys) + contributing factors.
- What went well / what hurt.
- Action items with owner + due date (prefer automated tests over prose).

## 10. Drills & verification

- Quarterly: PITR restore drill on staging (record RTO/RPO).
- Database restore drill (real Docker infra): `scripts/ops/db-restore-drill.sh`
  → latest evidence `docs/dr-drill-2026-12-22.md` (RTO 109 s, fingerprint match).
- Audit chain drill (real PostgreSQL + Redis, scratch DB):
  `scripts/ops/audit-chain-drill.ts` → latest evidence
  `docs/audit-chain-drill-2026-12-22.md` (append → verify → tamper → detected;
  two real hashing bugs found and fixed).
- R2 signed-URL drill (S3-compatible Docker server):
  `scripts/ops/r2-signed-url-drill.ts` → latest evidence
  `docs/r2-signed-url-drill-2026-12-22.md` (scheme bug found and fixed).
- Semi-annual: DB failover drill (`dr-failover.sh` against a scratch standby).
- Every release: `pnpm verify:all` (CI quality gate) must be green.
- Static checks on the DR scripts are pinned by
  `scripts/test-phase140-contracts.ts`.
