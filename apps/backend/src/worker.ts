// SSOT Phase 132 §3.1 — backend Worker entry (wrangler main)
// Canonical: apps/backend/src/worker.ts
// - Thin wiring only: the proxy/health logic lives in
//   edge/cloudflare-workers/api-edge-proxy.ts (contract-tested).
// - The NestJS/Fastify API runs in containers; this Worker is the edge
//   router in front of it (README §11.6). Edge-only duties (HLS gatekeeper,
//   video event router) stay in their own workers under src/edge/.
import { handleEdgeRequest, type EdgeProxyEnv } from './edge/cloudflare-workers/api-edge-proxy';

export type WorkerEnv = EdgeProxyEnv;

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleEdgeRequest(request, env);
  },
};
