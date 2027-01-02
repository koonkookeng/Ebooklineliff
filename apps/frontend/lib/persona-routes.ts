// SSOT — Edge-safe persona route ownership + RBAC rules (no workspace imports).
// Canonical: apps/frontend/lib/persona-routes.ts
// Used by middleware (edge runtime) and client persona UI.

export type PersonaId = 'CLIENT' | 'CREATOR' | 'ADMIN';

export const PERSONA_IDS: readonly PersonaId[] = ['CLIENT', 'CREATOR', 'ADMIN'] as const;

export function normalizePersona(value: string | null | undefined): PersonaId {
  const raw = (value ?? '').trim().toUpperCase();
  if (raw === 'CREATOR' || raw === 'MERCHANT' || raw === 'SELLER' || raw === 'INSTRUCTOR') {
    return 'CREATOR';
  }
  if (raw === 'ADMIN' || raw === 'SUPER_ADMIN' || raw === 'HQ') return 'ADMIN';
  return 'CLIENT';
}

/** Immersive / shared routes that never require a persona gate. */
export function isPublicPersonaRoute(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/storefront' ||
    pathname === '/offline' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/scan-login') ||
    pathname === '/consent' ||
    pathname === '/maintenance' ||
    pathname.startsWith('/maintenance/') ||
    pathname.startsWith('/pdp/') ||
    pathname.startsWith('/catalog') ||
    pathname.startsWith('/search') ||
    pathname.startsWith('/share/preview') ||
    pathname.startsWith('/verify/') ||
    pathname.startsWith('/resolve') ||
    pathname.startsWith('/r/')
  );
}

/**
 * Phase 171: authenticated routes shared by all three persona frontends.
 * They use ONE page component but render inside the caller's persona chrome;
 * ownership is resolved from `?persona=` (then session persona), never from
 * a fixed route owner, so middleware never redirects one persona away.
 */
export const SHARED_PERSONA_ROUTES = ['/notifications'] as const;

export function isSharedPersonaRoute(pathname: string): boolean {
  return (SHARED_PERSONA_ROUTES as readonly string[]).some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

const ADMIN_EXACT = ['/admin', '/sandbox', '/financial-clearinghouse', '/fulfillment/batch-print', '/moderation', '/hr-dashboard'];
const ADMIN_PREFIXES = [
  '/admin/',
  '/dashboard/audit-logs',
  '/dashboard/storage-management',
  '/finance/',
  '/super-admin/',
  '/users/',
];

/** Which persona frontend owns a protected route. */
export function personaRouteOwner(pathname: string): PersonaId | null {
  if (isPublicPersonaRoute(pathname)) return null;
  if (isSharedPersonaRoute(pathname)) return null;
  if (ADMIN_EXACT.includes(pathname) || ADMIN_PREFIXES.some((p) => pathname.startsWith(p))) {
    return 'ADMIN';
  }
  if (
    pathname === '/merchant' ||
    pathname.startsWith('/merchant/') ||
    pathname === '/inventory' ||
    pathname.startsWith('/inventory/') ||
    pathname === '/seller' ||
    pathname.startsWith('/seller/') ||
    pathname === '/payout-center' ||
    pathname.startsWith('/payout-center/') ||
    pathname === '/corporate' ||
    pathname.startsWith('/corporate/') ||
    pathname === '/creator' ||
    pathname.startsWith('/creator/') ||
    pathname === '/builder' ||
    pathname.startsWith('/builder/') ||
    pathname === '/courses' ||
    pathname.startsWith('/courses/') ||
    pathname === '/fulfillment' ||
    pathname.startsWith('/fulfillment/')
  ) {
    return 'CREATOR';
  }
  return 'CLIENT';
}

export function personaForRole(role: string | null | undefined): PersonaId | null {
  const normalized = (role ?? '').trim().toUpperCase();
  if (normalized === 'MEMBER') return 'CLIENT';
  if (normalized === 'SELLER' || normalized === 'INSTRUCTOR') return 'CREATOR';
  if (
    normalized === 'SUPER_ADMIN' ||
    normalized === 'FINANCE_ADMIN' ||
    normalized === 'CONTENT_MODERATOR' ||
    normalized === 'SUPPORT_STAFF'
  ) {
    return 'ADMIN';
  }
  return null;
}

export function isAdminRole(role: string | null | undefined): boolean {
  const normalized = (role ?? '').trim().toUpperCase();
  return (
    normalized === 'SUPER_ADMIN' ||
    normalized === 'FINANCE_ADMIN' ||
    normalized === 'CONTENT_MODERATOR' ||
    normalized === 'SUPPORT_STAFF'
  );
}

/** RBAC/ABAC gate: admins govern every frontend; creators also browse the client frontend. */
export function roleAllowedForPersona(role: string | null | undefined, persona: PersonaId): boolean {
  const normalized = (role ?? '').trim().toUpperCase();
  if (!normalized) return false;
  if (persona === 'CLIENT') return true;
  if (persona === 'ADMIN') return isAdminRole(normalized);
  if (persona === 'CREATOR') {
    return normalized === 'SELLER' || normalized === 'INSTRUCTOR' || isAdminRole(normalized);
  }
  return false;
}

export function personaLoginPath(persona: PersonaId): string {
  return `/login/${persona.toLowerCase()}`;
}

export function personaSignupPath(persona: PersonaId): string {
  return `/signup/${persona.toLowerCase()}`;
}

export function personaHomePath(persona: PersonaId): string {
  if (persona === 'ADMIN') return '/admin';
  if (persona === 'CREATOR') return '/merchant';
  return '/storefront';
}

export function personaHeaderValue(persona: PersonaId): string {
  if (persona === 'ADMIN') return 'ADMIN';
  if (persona === 'CREATOR') return 'CREATOR';
  return 'BUYER';
}
