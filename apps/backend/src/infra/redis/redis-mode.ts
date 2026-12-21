// SSOT Phase 135 §11.10 — Redis topology selection
// Canonical: apps/backend/src/infra/redis/redis-mode.ts
// - Production stays Redis Cluster (slot-aware, 6 nodes in compose).
// - Local development / single-node tests can opt into standalone with
//   REDIS_MODE=standalone (default is cluster, so nothing changes silently).
// - Pure helpers only; RedisClusterService owns the clients.
export type RedisMode = 'cluster' | 'standalone';

export interface RedisNode {
  host: string;
  port: number;
}

/** Unknown/absent mode falls back to cluster (fail toward production shape). */
export function resolveRedisMode(raw: string | undefined): RedisMode {
  return raw?.trim().toLowerCase() === 'standalone' ? 'standalone' : 'cluster';
}

function parseNode(raw: string): RedisNode | null {
  const [host, portRaw] = raw.trim().split(':');
  if (!host) return null;
  const port = Number.parseInt(portRaw ?? '6379', 10);
  return { host, port: Number.isNaN(port) ? 6379 : port };
}

/** Comma-separated host:port list -> nodes (defaults to the compose node). */
export function parseRedisNodes(raw: string | undefined, fallback = '172.28.0.11:6379'): RedisNode[] {
  const parsed = (raw ?? '')
    .split(',')
    .map(parseNode)
    .filter((n): n is RedisNode => n !== null);
  if (parsed.length > 0) return parsed;
  const fallbackNode = parseNode(fallback);
  return [fallbackNode ?? { host: '172.28.0.11', port: 6379 }];
}

/** Standalone dial string: explicit REDIS_URL wins, else the first node. */
export function standaloneRedisUrl(nodes: RedisNode[], explicitUrl?: string | null): string {
  const url = explicitUrl?.trim();
  if (url) return url;
  const first = nodes[0] ?? { host: 'localhost', port: 6379 };
  return `redis://${first.host}:${first.port}`;
}
