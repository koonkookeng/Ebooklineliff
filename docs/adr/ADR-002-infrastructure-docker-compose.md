# ADR-002: Local Infrastructure Topology — PostgreSQL 16 (pgvector) + Redis 7.2 Cluster

- Status: Accepted (Atomic Phase 002, PHASE-144-XZ-EXTENDED)
- Date: 2026-12-22 (recorded retrospectively during review pass 4)
- SSOT: `docker-compose.yml`, `packages/shared/src/schemas/infra-env.schema.ts`, `apps/backend/src/infra/{postgres,redis,database,cloudflare}`

## Context

Phase 002 defines the infrastructure contract the backend boots against: one PostgreSQL 16
image with pgvector, a six-node Redis 7.2 cluster (3 masters + 3 replicas), the env
variables that describe them, and the NestJS providers that connect to them. Everything
downstream (caching, edge chunks, sessions, vector search) assumes these choices.

## Decision

1. **Single compose network `omni-network` (172.28.0.0/16), static IPs.** Postgres is
   `172.28.0.2`; Redis nodes are `.11`–`.16`; the cluster-init one-shot fills the six
   slots. Static addressing lets the cluster announce reachable node addresses without
   DNS round-robin.
2. **Postgres is `pgvector/pgvector:pg16`** with `init-extensions.sql` enabling
   `uuid-ossp`, `pg_trgm`, `vector` and an HNSW cosine index; `postgresql.conf` is the
   tuning baseline (`max_connections=300`, `shared_buffers=1GB`, …) so a later PgBouncer
   layer does not need a new image.
3. **Redis is a real 6-node cluster, with a documented standalone escape hatch.**
   `resolveRedisMode`/`parseRedisNodes` (Phase 135) select standalone when the
   deployment cannot form a cluster; the default stays `cluster` because the cache
   layer (Phase 002 §6) relies on cluster-aware keys (`{hash-tag}`).
4. **Secrets come from the environment, fail-closed.** Compose uses
   `${VAR:?VAR is required}`; `generate-cluster-config.sh` refuses to render configs
   without `REDIS_PASSWORD`; no hard-coded secret is a fallback. Container healthchecks
   and the cluster-init step use `REDISCLI_AUTH` instead of `redis-cli -a` so the
   password is not on a command line.
5. **Cluster formation is a health-gated, retried one-shot.** `redis-cluster-init`
   depends on `service_healthy` for all six nodes, retries `--cluster create` up to 10
   times and carries `restart: on-failure`, so a transient node hiccup cannot leave the
   cluster unformed.
6. **Vector search is tenant-scoped.** `content_vector_embeddings` carries a mandatory
   `tenant_id`; `PrismaService.searchSimilarEbookChapters` requires a tenant id and
   filters on it. (The canonical Phase 091 store is `ContentVectorEmbedding` +
   `match_content_vectors`; the Phase 002 table remains for the initial baseline.)
7. **Prisma pool lifecycle** is explicit (`onModuleInit` `$connect`, `onModuleDestroy`
   `$disconnect`); Redis disconnects both the main client and the duplicated subscriber.

## Deviations / open items

- The phase text lists `infra/…` at the repo root; the canonical location is
  `apps/backend/src/infra/{postgres,redis}` (compose mounts and legacy verifiers use
  it). Kept as-is; recorded in the phase status block.
- `InfrastructureEnvSchema` is the env SSOT but is not parsed at boot (only
  `AppConfigSchema` is); tracked as **F-012** in `docs/review-pass4-findings.md`.
- `DATABASE_POOL_MIN/MAX` are declared but not yet passed to the Prisma client; the
  default pool is used. Tracked with F-012.
- `scaleReads: 'slave'` is kept (read offload) with the known caveat that replica lag
  can serve stale cache reads; entitlement/session paths are being reviewed per phase.

## Consequences

- Changing the network or Redis topology requires updating `redis-mode.ts` and the
  compose health gates together.
- Any new secret in compose must use `:?` and must not be passed on a command line.
- Vector features should target `match_content_vectors` (Phase 091) with a tenant id.
