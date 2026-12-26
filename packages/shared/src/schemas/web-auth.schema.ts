// SSOT Phase 131 §3.1 — Hybrid web identity contracts (LINE Web OAuth / Google OIDC / Email Magic Link)
// Canonical: packages/shared/src/schemas/web-auth.schema.ts
//
// This file is additive to the Phase 005 `auth-contract.ts`. It deliberately does NOT
// modify `AuthProviderEnum` (GraphQL enum + Phase 005 clients remain byte-compatible).
// The `Account.provider` column is a free-form String, so new providers can be added
// without a database enum migration.
import { z } from 'zod';
import { PersonaEnum, PERSONA_HOME, personaForRole, type Persona } from './persona-auth.schema';

/** Interactive browser providers that redirect through an authorization-code flow. */
export const WebAuthProviderEnum = z.enum(['LINE_WEB', 'GOOGLE']);
export type WebAuthProvider = z.infer<typeof WebAuthProviderEnum>;

/** Every identity source persisted in `Account.provider`. */
export const AccountProviderEnum = z.enum([
  'LINE_LIFF',
  'LINE_WEB',
  'GOOGLE',
  'EMAIL',
  'EMAIL_MAGIC_LINK',
]);
export type AccountProvider = z.infer<typeof AccountProviderEnum>;

const TenantIdentifierSchema = z
  .string()
  .min(1, 'Tenant is required')
  .max(128, 'Tenant identifier is too long')
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/, 'Invalid tenant identifier');

/**
 * Only same-origin absolute paths are accepted as a post-login destination.
 * Rejects protocol-relative (`//evil`), backslash tricks, control chars and
 * absolute URLs so the callback can never become an open redirect.
 */
export function sanitizeNextPath(next: unknown, fallback = '/'): string {
  if (typeof next !== 'string') return fallback;
  const value = next.trim();
  if (!value) return fallback;
  if (value.length > 512) return fallback;
  if (!value.startsWith('/')) return fallback;
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (/\\/.test(value)) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}

/**
 * Which persona frontend owns a path (mirrors the edge persona-routes SSOT).
 * Public/immersive paths (storefront, catalog, reader, checkout, verify, …)
 * return null — they are persona-neutral destinations.
 */
export function personaRouteOwnerForNext(pathname: string): Persona | null {
  const path = pathname.split('?')[0] ?? pathname;
  if (
    path === '/' ||
    path === '/storefront' ||
    path.startsWith('/login') ||
    path.startsWith('/signup') ||
    path.startsWith('/auth') ||
    path.startsWith('/scan-login') ||
    path === '/consent' ||
    path === '/maintenance' ||
    path.startsWith('/maintenance/') ||
    path.startsWith('/pdp/') ||
    path.startsWith('/catalog') ||
    path.startsWith('/search') ||
    path.startsWith('/share') ||
    path.startsWith('/verify/') ||
    path.startsWith('/resolve') ||
    path.startsWith('/reader/') ||
    path.startsWith('/player/') ||
    path.startsWith('/course/') ||
    path.startsWith('/quiz/') ||
    path.startsWith('/ai-chat/') ||
    path.startsWith('/live/') ||
    path.startsWith('/preview/')
  ) {
    return null;
  }
  const ADMIN_EXACT = ['/admin', '/sandbox', '/financial-clearinghouse', '/fulfillment/batch-print', '/moderation', '/notifications', '/hr-dashboard'];
  const ADMIN_PREFIXES = ['/admin/', '/dashboard/audit-logs', '/dashboard/storage-management', '/finance/', '/super-admin/', '/users/'];
  if (ADMIN_EXACT.includes(path) || ADMIN_PREFIXES.some((p) => path.startsWith(p))) return 'ADMIN';
  const CREATOR_PREFIXES = ['/merchant', '/inventory', '/seller', '/payout-center', '/corporate', '/creator', '/builder', '/courses', '/fulfillment'];
  if (CREATOR_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return 'CREATOR';
  return 'CLIENT';
}

/**
 * Persona-scoped post-login destination. An explicit `next` is honored only
 * when it belongs to the same persona frontend (or is persona-neutral);
 * a `next` leaked from another persona's login page (e.g. /admin carried
 * into the Creator tab) falls back to that persona's home. This keeps the
 * CLIENT, CREATOR and ADMIN frontends strictly separated at sign-in.
 */
export function resolvePersonaNext(persona: Persona | undefined, next: unknown): string {
  if (!persona) return sanitizeNextPath(next);
  const home = PERSONA_HOME[persona];
  const clean = sanitizeNextPath(next, home);
  const { pathname, suffix } = splitDestination(clean);
  // Generic entry defaults never keep creators/admins on the client home.
  if (pathname === '/' || (pathname === '/storefront' && persona !== 'CLIENT')) {
    return `${home}${suffix}`;
  }
  const owner = personaRouteOwnerForNext(clean);
  return owner === null || owner === persona ? clean : home;
}

/** Path component of a sanitised same-origin destination (no query/hash). */
function splitDestination(destination: string): { pathname: string; suffix: string } {
  const pathname = destination.split(/[?#]/, 1)[0] || '/';
  return { pathname, suffix: destination.slice(pathname.length) };
}

/**
 * Role-derived post-login landing for flows where the user did not pick a
 * persona tab first (LIFF rich-menu auto-login, QR handoff, magic link from
 * the generic `/login`, post-login success screen).
 *
 * CLIENT (MEMBER)      -> /storefront
 * CREATOR (SELLER etc) -> /merchant
 * ADMIN (HQ roles)     -> /admin
 *
 * An explicit deep link is preserved only when it belongs to the user's
 * persona frontend (or is a shared discovery route). Generic defaults such as
 * `/` and `/storefront` fall back to the role's own home so creators and
 * admins never land on the client frontend by accident.
 */
export function resolveRoleLanding(role: string | null | undefined, next?: unknown): string {
  const persona = personaForRole(role) ?? 'CLIENT';
  const home = PERSONA_HOME[persona];
  if (next === undefined || next === null || next === '') return home;
  const clean = sanitizeNextPath(next, home);
  const { pathname, suffix } = splitDestination(clean);
  // Root/storefront defaults (including `?tenant=…` variants) belong to the
  // client frontend; other personas go to their own home instead of looping.
  if (pathname === '/' || pathname === '/storefront') return `${home}${suffix}`;
  if (/^\/(auth|api|login|signup|scan-login)(\/|$)/i.test(pathname)) return home;
  const owner = personaRouteOwnerForNext(clean);
  if (owner === persona) return clean;
  if (owner === null) return clean;
  return home;
}

export const WebAuthStartInputSchema = z.object({
  provider: WebAuthProviderEnum,
  tenant: TenantIdentifierSchema,
  redirectUri: z.string().url('redirectUri must be an absolute URL'),
  next: z.string().max(512).optional(),
  // Persona frontend the user started from (CLIENT/CREATOR/ADMIN). The BFF
  // forwards it so the backend can assign/gate the role server-side and
  // default `next` to that persona's home — mirroring password auth.
  persona: PersonaEnum.optional(),
});
export type WebAuthStartInput = z.infer<typeof WebAuthStartInputSchema>;

export const WebAuthCallbackInputSchema = z.object({
  provider: WebAuthProviderEnum,
  code: z.string().min(1, 'Authorization code is required').max(4096),
  state: z.string().min(16, 'Invalid OAuth state').max(512),
  redirectUri: z.string().url('redirectUri must be an absolute URL'),
});
export type WebAuthCallbackInput = z.infer<typeof WebAuthCallbackInputSchema>;

export const MagicLinkRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address'),
  tenant: TenantIdentifierSchema,
  appUrl: z.string().url('appUrl must be an absolute URL'),
  next: z.string().max(512).optional(),
});
export type MagicLinkRequest = z.infer<typeof MagicLinkRequestSchema>;

export const MagicLinkVerifySchema = z.object({
  token: z.string().min(20, 'Invalid magic link token').max(512),
});
export type MagicLinkVerify = z.infer<typeof MagicLinkVerifySchema>;

/** Server-side Redis record for an in-flight authorization-code flow. */
export const OAuthStateRecordSchema = z.object({
  provider: WebAuthProviderEnum,
  tenantId: z.string().uuid(),
  redirectUri: z.string().url(),
  codeVerifier: z.string().min(43).max(128),
  nonce: z.string().min(16).max(128),
  next: z.string().max(512),
  persona: PersonaEnum.optional(),
  createdAt: z.number().int().nonnegative(),
});
export type OAuthStateRecord = z.infer<typeof OAuthStateRecordSchema>;

/** Server-side Redis record for a single-use email magic link. */
export const MagicLinkRecordSchema = z.object({
  email: z.string().email(),
  tenantId: z.string().uuid(),
  next: z.string().max(512),
  createdAt: z.number().int().nonnegative(),
});
export type MagicLinkRecord = z.infer<typeof MagicLinkRecordSchema>;

/** Normalized identity returned by every provider adapter. */
export const WebIdentitySchema = z.object({
  provider: AccountProviderEnum,
  providerAccountId: z.string().min(1),
  email: z.string().email().nullable(),
  emailVerified: z.boolean(),
  displayName: z.string().min(1).nullable(),
  avatarUrl: z.string().url().nullable(),
  nonce: z.string().nullable().optional(),
});
export type WebIdentity = z.infer<typeof WebIdentitySchema>;

export const WebAuthStartResponseSchema = z.object({
  authorizeUrl: z.string().url(),
  state: z.string().min(16),
  expiresInSec: z.number().int().positive(),
});
export type WebAuthStartResponse = z.infer<typeof WebAuthStartResponseSchema>;

export const WebAuthSessionResponseSchema = z.object({
  accessToken: z.string().min(10),
  refreshToken: z.string().uuid(),
  expiresIn: z.number().int().positive(),
  sessionId: z.string().uuid(),
  isNewUser: z.boolean(),
  next: z.string().min(1),
  user: z.object({
    id: z.string().uuid(),
    displayName: z.string().min(1),
    avatarUrl: z.string().url().nullable(),
    email: z.string().email().nullable(),
    role: z.string().min(1),
    tenantId: z.string().uuid(),
  }),
});
export type WebAuthSessionResponse = z.infer<typeof WebAuthSessionResponseSchema>;

export const EmailMagicLinkAcceptedSchema = z.object({
  ok: z.literal(true),
  // Always returned so callers cannot enumerate registered emails.
  expiresInSec: z.number().int().positive(),
});
export type EmailMagicLinkAccepted = z.infer<typeof EmailMagicLinkAcceptedSchema>;

/** PKCE helpers (RFC 7636 S256). Pure and runtime-agnostic. */
export function pkceChallengeFromVerifier(verifier: string): string {
  // Node-only: callers import this from server code, never from the browser bundle.
  // Dynamic specifier prevents webpack from statically resolving node:crypto into client chunks.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const nodeCrypto = 'node:crypto';
  const { createHash } = require(nodeCrypto) as typeof import('node:crypto');
  return createHash('sha256')
    .update(verifier, 'ascii')
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}
