// SSOT Phase 168 — API Client with 6 Context Headers & TraceId parsing
// Canonical: apps/frontend/infrastructure/client-pwa/api-client.ts

export interface ApiClientOptions extends RequestInit {
  personaType?: string;
  is2faVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
  idempotencyKey?: string;
}

export interface ApiResponse<T = unknown> {
  data: T | null;
  status: number;
  ok: boolean;
  traceId: string | null;
  error?: string;
}

let fallbackIdempotencyCounter = 0;

function generateIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `idemp-${hex}`;
    }
  } catch {
    // fall through to monotonic fallback
  }
  fallbackIdempotencyCounter += 1;
  return `idemp-${Date.now().toString(36)}-${fallbackIdempotencyCounter.toString(36)}`;
}

export async function clientFetch<T = unknown>(
  url: string,
  options: ApiClientOptions = {},
): Promise<ApiResponse<T>> {
  const {
    personaType = 'CLIENT',
    is2faVerified = false,
    locale = 'th-TH',
    currency = 'THB',
    country = 'TH',
    idempotencyKey = generateIdempotencyKey(),
    headers: initHeaders,
    ...rest
  } = options;

  const headers = new Headers(initHeaders);
  headers.set('X-Persona-Type', personaType);
  headers.set('X-2FA-Verified', String(is2faVerified));
  headers.set('X-Locale', locale);
  headers.set('X-Currency', currency);
  headers.set('X-Country', country);
  headers.set('X-Idempotency-Key', idempotencyKey);
  if (!headers.has('content-type') && rest.body && typeof rest.body === 'string') {
    headers.set('content-type', 'application/json');
  }

  let res: Response;
  let traceId: string | null = null;
  try {
    res = await fetch(url, { ...rest, headers });
    traceId =
      res.headers.get('x-trace-id') ||
      res.headers.get('x-request-id') ||
      res.headers.get('traceid');
  } catch (err) {
    return {
      data: null,
      status: 0,
      ok: false,
      traceId: null,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }

  let data: T | null = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const json = (await res.json()) as any;
      if (json && typeof json === 'object') {
        if ('traceId' in json && typeof json.traceId === 'string') {
          traceId = json.traceId;
        }
        if ('data' in json) {
          data = json.data as T;
        } else {
          data = json as T;
        }
      } else {
        data = json as T;
      }
    } catch {
      data = null;
    }
  }

  return {
    data,
    status: res.status,
    ok: res.ok,
    traceId,
    error: res.ok ? undefined : `API error status ${res.status}`,
  };
}
