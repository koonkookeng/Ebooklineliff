// SSOT Phase 144 §11.14 item 5 — local k6 smoke profile (real infra)
// Canonical: test/k6/smoke-local.js
// - Small, runnable profile for the development desktop: verifies the API
//   answers under concurrency and records real latency percentiles.
// - The 50k-VU production profile stays in phase126-*.js (needs a load fleet);
//   this smoke mirrors the same health surface, not the same scale.
// Run:
//   docker run --rm --network host -v "$PWD/test/k6:/scripts" grafana/k6 \
//     run --env API_BASE_URL=http://localhost:4100 /scripts/smoke-local.js
import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.API_BASE_URL || 'http://localhost:4100';

export const options = {
  vus: Number(__ENV.VUS || 20),
  duration: __ENV.DURATION || '20s',
  thresholds: {
    http_req_duration: ['p(95)<200', 'p(99)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/api/v1/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const live = http.get(`${BASE_URL}/api/v1/healthz/live`);
  check(live, { 'live 200': (r) => r.status === 200 });
}
