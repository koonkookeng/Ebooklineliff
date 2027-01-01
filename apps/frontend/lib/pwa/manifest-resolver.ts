// SSOT Phase 167 D2/D4 (infrastructure/service-worker/manifest-resolver)
// Canonical: apps/frontend/lib/pwa/manifest-resolver.ts
// - Builds a dynamic tenant + persona Web App Manifest. Pure and edge-safe.
// - Icons always carry 192 / 512 / maskable entries (D20 installability).
// - Zero new deps (the manifest is validated by the shared Zod contract).
import {
  PWA_MANIFEST_ICONS,
  PWA_PERSONA_LABEL,
  PWA_PERSONA_START_URL,
  PwaManifestSchema,
  PwaPersonaEnum,
  TenantPwaConfigSchema,
  type PwaManifest,
  type PwaPersona,
  type TenantPwaConfig,
} from '@repo/shared';

const DEFAULT_THEME = {
  themeColor: '#0B1220',
  backgroundColor: '#0B1220',
  accentColor: '#10B981',
} as const;

const TENANT_PWA_CONFIGS: Record<string, Omit<TenantPwaConfig, 'tenantId'>> = {
  default: {
    name: 'Omni-Apex Storefront',
    shortName: 'OmniApex',
    ...DEFAULT_THEME,
  },
  kookoobook: {
    name: 'kookoobook — E-Book & Courses',
    shortName: 'kookoobook',
    ...DEFAULT_THEME,
  },
  'company-alpha': {
    name: 'Company Alpha Academy',
    shortName: 'Alpha',
    ...DEFAULT_THEME,
    accentColor: '#34D399',
  },
};

function titleCaseSlug(slug: string): string {
  return slug
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function cleanTenant(raw: string | null | undefined): string {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(value)) return 'default';
  return value;
}

/** Resolve a tenant slug into a validated PWA theme/branding config. */
export function resolveTenantPwaConfig(rawTenant?: string | null): TenantPwaConfig {
  const tenantId = cleanTenant(rawTenant);
  const known = TENANT_PWA_CONFIGS[tenantId];
  if (known) return TenantPwaConfigSchema.parse({ tenantId, ...known });
  const label = titleCaseSlug(tenantId) || 'Omni-Apex';
  return TenantPwaConfigSchema.parse({
    tenantId,
    name: `${label} — Omni-Apex`,
    shortName: label.slice(0, 12),
    ...DEFAULT_THEME,
  });
}

export function resolvePwaPersona(raw?: string | null): PwaPersona {
  const parsed = PwaPersonaEnum.safeParse((raw ?? '').trim().toUpperCase());
  return parsed.success ? parsed.data : 'CLIENT';
}

function withQuery(url: string, params: Record<string, string | undefined>): string {
  const [pathAndMaybeQuery] = url.split('#');
  const [path, existingQuery] = pathAndMaybeQuery.split('?');
  const search = new URLSearchParams(existingQuery ?? '');
  for (const [key, value] of Object.entries(params)) {
    if (value && value !== 'default') search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Build the Web App Manifest for `?tenant=` + `?persona=`. */
export function buildTenantManifest(input: {
  tenant?: string | null;
  persona?: string | null;
} = {}): PwaManifest {
  const config = resolveTenantPwaConfig(input.tenant);
  const persona = resolvePwaPersona(input.persona);
  const tenantQuery = config.tenantId !== 'default' ? config.tenantId : undefined;
  const startUrl = withQuery(PWA_PERSONA_START_URL[persona], {
    tenant: tenantQuery,
  });
  const manifest: PwaManifest = {
    id: withQuery('/manifest.webmanifest', {
      tenant: tenantQuery,
      persona: persona === 'CLIENT' ? undefined : persona.toLowerCase(),
    }),
    name: `${config.name} — ${PWA_PERSONA_LABEL[persona]}`,
    short_name: config.shortName,
    description:
      'Omni-Apex multi-tenant E-Book, course and commerce platform — installable PWA with offline library access.',
    start_url: startUrl,
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: config.backgroundColor,
    theme_color: config.themeColor,
    lang: 'th',
    dir: 'ltr',
    categories: ['shopping', 'education', 'books'],
    icons: [...PWA_MANIFEST_ICONS],
    shortcuts: buildPersonaShortcuts(persona, tenantQuery),
  };
  return PwaManifestSchema.parse(manifest);
}

function buildPersonaShortcuts(persona: PwaPersona, tenantQuery?: string): NonNullable<PwaManifest['shortcuts']> {
  if (persona === 'CREATOR') {
    return [
      { name: 'Merchant Studio', url: withQuery('/merchant', { tenant: tenantQuery }) },
      { name: 'Orders', url: withQuery('/merchant/orders', { tenant: tenantQuery }) },
      { name: 'Payouts', url: withQuery('/merchant/payouts', { tenant: tenantQuery }) },
    ];
  }
  if (persona === 'ADMIN') {
    return [
      { name: 'HQ Analytics', url: withQuery('/admin/analytics', { tenant: tenantQuery }) },
      { name: 'KYC Queue', url: withQuery('/admin/kyc-queue', { tenant: tenantQuery }) },
      { name: 'Slip Review', url: withQuery('/finance/slip-review', { tenant: tenantQuery }) },
    ];
  }
  return [
    { name: 'Catalog', url: withQuery('/catalog', { tenant: tenantQuery }) },
    { name: 'My Library', url: withQuery('/library', { tenant: tenantQuery }) },
    { name: 'Cart', url: withQuery('/cart', { tenant: tenantQuery }) },
  ];
}

export function manifestHref(input: { tenant?: string | null; persona?: string | null } = {}): string {
  const config = resolveTenantPwaConfig(input.tenant);
  const persona = resolvePwaPersona(input.persona);
  const params = new URLSearchParams();
  if (config.tenantId !== 'default') params.set('tenant', config.tenantId);
  if (persona !== 'CLIENT') params.set('persona', persona.toLowerCase());
  const qs = params.toString();
  return qs ? `/manifest.webmanifest?${qs}` : '/manifest.webmanifest';
}
