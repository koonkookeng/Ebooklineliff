// SSOT screenshot/0_home/home.md — 6 standard context headers for every request.
// Canonical: apps/frontend/lib/context-headers.ts
// - Zero deps; CSPRNG idempotency key (no Math.random) with a deterministic
//   monotonic fallback when Web Crypto is unavailable (SSR/test environments).

export type PersonaType = 'BUYER' | 'CREATOR' | 'MERCHANT' | 'ADMIN' | 'GUEST';

export interface StorefrontRequestContext {
  personaType?: PersonaType | string;
  twoFactorVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
  idempotencyKey?: string;
}

export const DEFAULT_STOREFRONT_CONTEXT = {
  personaType: 'BUYER' as PersonaType,
  twoFactorVerified: false,
  locale: 'th-TH',
  currency: 'THB',
  country: 'TH',
} as const;

let fallbackCounter = 0;

export function newIdempotencyKey(): string {
  try {
    const cryptoApi = globalThis.crypto;
    if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
      return `idem-${cryptoApi.randomUUID()}`;
    }
    if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      cryptoApi.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `idem-${hex}`;
    }
  } catch {
    // fall through to monotonic fallback
  }
  fallbackCounter += 1;
  return `idem-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}

/** Build the 6 canonical context headers attached to every storefront request. */
export function buildContextHeaders(ctx: StorefrontRequestContext = {}): Record<string, string> {
  const locale = ctx.locale ?? DEFAULT_STOREFRONT_CONTEXT.locale;
  const currency = ctx.currency ?? DEFAULT_STOREFRONT_CONTEXT.currency;
  const country = ctx.country ?? DEFAULT_STOREFRONT_CONTEXT.country;
  return {
    'X-Persona-Type': normalizePersona(ctx.personaType),
    'X-2FA-Verified': ctx.twoFactorVerified ? 'true' : 'false',
    'X-Locale': locale,
    'X-Currency': currency,
    'X-Country': country,
    'X-Idempotency-Key': ctx.idempotencyKey ?? newIdempotencyKey(),
  };
}

function normalizePersona(value: string | undefined): string {
  const trimmed = (value ?? DEFAULT_STOREFRONT_CONTEXT.personaType).trim();
  return trimmed || DEFAULT_STOREFRONT_CONTEXT.personaType;
}

/** Pass through the canonical context headers from a BFF Request. */
export function forwardContextHeaders(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of [
    'x-persona-type',
    'x-2fa-verified',
    'x-locale',
    'x-currency',
    'x-country',
    'x-idempotency-key',
  ]) {
    const value = req.headers.get(name);
    if (value) out[name] = value;
  }
  return out;
}
