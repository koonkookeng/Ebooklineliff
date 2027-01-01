// SSOT Phase 167 D12/D19 — Web Push subscription BFF (authenticated)
// Canonical: apps/frontend/app/api/pwa/push-subscription/route.ts
// - The backend has no Web Push persistence model yet; this BFF validates the
//   subscription contract, binds it to the authenticated user/tenant, and keeps
//   an in-process registry (swap to backend proxy when the model lands).
// - Never caches (zero-leak; middleware marks the route NetworkOnly).
// - GET returns the VAPID public key + current user's subscription metadata
//   (never the private p256dh/auth secrets in list responses).
import { NextResponse, type NextRequest } from 'next/server';
import {
  PushSubscriptionPayloadSchema,
  type PushSubscriptionPayload,
} from '@repo/shared';

interface StoredPushSubscription extends PushSubscriptionPayload {
  userId: string;
  updatedAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __omniApexPushSubscriptions?: Map<string, StoredPushSubscription>;
};
const store: Map<string, StoredPushSubscription> =
  globalStore.__omniApexPushSubscriptions ?? new Map<string, StoredPushSubscription>();
globalStore.__omniApexPushSubscriptions = store;

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

function userIdOf(req: NextRequest): string | null {
  const id = req.headers.get('x-user-id')?.trim();
  return id ? id : null;
}

function tenantOf(req: NextRequest, body?: PushSubscriptionPayload): string {
  return (
    body?.tenantId ??
    req.headers.get('x-tenant-id')?.trim() ??
    req.headers.get('x-tenant-identifier')?.trim() ??
    'default'
  );
}

function maskEndpoint(endpoint: string): string {
  try {
    const url = new URL(endpoint);
    return `${url.origin}${url.pathname.slice(0, 12)}…`;
  } catch {
    return endpoint.slice(0, 16);
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const userId = userIdOf(req);
  if (!userId) return noStoreJson({ ok: false, error: 'unauthorized' }, 401);
  const tenant = tenantOf(req);
  const rows = [...store.values()]
    .filter((row) => row.userId === userId && row.tenantId === tenant)
    .map((row) => ({
      endpointPreview: maskEndpoint(row.endpoint),
      tenantId: row.tenantId,
      persona: row.persona,
      topics: row.topics,
      updatedAt: row.updatedAt,
    }));
  const vapidPublicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    null;
  return noStoreJson({ ok: true, vapidPublicKey, subscriptions: rows });
}

function parseBody(raw: string): { ok: true; data: PushSubscriptionPayload } | { ok: false; error: string } {
  if (!raw || raw.length > 32 * 1024) return { ok: false, error: 'payload_too_large' };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  const parsed = PushSubscriptionPayloadSchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: 'invalid_subscription' };
  return { ok: true, data: parsed.data };
}

async function upsert(req: NextRequest): Promise<NextResponse> {
  const userId = userIdOf(req);
  if (!userId) return noStoreJson({ ok: false, error: 'unauthorized' }, 401);
  const raw = await req.text().catch(() => '');
  const parsed = parseBody(raw);
  if (!parsed.ok) return noStoreJson({ ok: false, error: parsed.error }, 400);
  const data = parsed.data;
  if (!data.topics.includes('security_alert')) {
    return noStoreJson({ ok: false, error: 'security_alert_required' }, 400);
  }
  if (!data.topics.length) return noStoreJson({ ok: false, error: 'topics_required' }, 400);
  const existing = store.get(data.endpoint);
  if (existing && existing.userId !== userId) {
    // Endpoint takeover guard: an endpoint belongs to one user only.
    return noStoreJson({ ok: false, error: 'endpoint_conflict' }, 409);
  }
  const record: StoredPushSubscription = {
    ...data,
    userId,
    updatedAt: Date.now(),
  };
  store.set(data.endpoint, record);
  return noStoreJson(
    {
      ok: true,
      subscription: {
        endpointPreview: maskEndpoint(record.endpoint),
        tenantId: record.tenantId,
        persona: record.persona,
        topics: record.topics,
        updatedAt: record.updatedAt,
      },
    },
    201,
  );
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  return upsert(req);
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  return upsert(req);
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const userId = userIdOf(req);
  if (!userId) return noStoreJson({ ok: false, error: 'unauthorized' }, 401);
  let endpoint = req.nextUrl.searchParams.get('endpoint')?.trim() ?? '';
  if (!endpoint) {
    try {
      const body = (await req.json()) as { endpoint?: unknown };
      if (typeof body?.endpoint === 'string') endpoint = body.endpoint.trim();
    } catch {
      // no body
    }
  }
  if (!endpoint) return noStoreJson({ ok: false, error: 'endpoint_required' }, 400);
  const existing = store.get(endpoint);
  if (!existing) return noStoreJson({ ok: true, removed: false });
  if (existing.userId !== userId) return noStoreJson({ ok: false, error: 'forbidden' }, 403);
  store.delete(endpoint);
  return noStoreJson({ ok: true, removed: true });
}
