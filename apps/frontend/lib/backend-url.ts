// SSOT — Backend origin for Next.js route handlers / server-side proxies.
// Canonical: apps/frontend/lib/backend-url.ts
//
// Runtime wiring (Docker Compose / production) always injects BACKEND_URL
// (e.g. http://backend:3000). Local `next dev` falls back to the host-published
// backend port (3001 in docker-compose.yml). Empty env values are skipped so a
// Docker build ARG left blank never collapses the URL to `""`.
const DEFAULT_BACKEND_URL = 'http://localhost:3001';

function nonEmpty(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function backendBaseUrl(): string {
  const raw =
    nonEmpty(process.env.BACKEND_URL) ??
    nonEmpty(process.env.NEXT_PUBLIC_BACKEND_URL) ??
    nonEmpty(process.env.NEXT_PUBLIC_API_URL) ??
    DEFAULT_BACKEND_URL;
  return raw.replace(/\/+$/, '');
}
