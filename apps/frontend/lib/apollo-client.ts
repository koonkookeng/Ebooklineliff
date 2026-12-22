// SSOT Phase 004 §6.1 — Apollo Client for Next.js 15 LIFF (tenant + JWT headers)
// - SSR-safe: browser globals are read only inside the per-request context link.
// - Auth source of truth (Phases 005/006): same-origin HttpOnly `__Host-` session
//   cookie forwarded by the `/api/graphql` BFF; never browser storage. A
//   Bearer header is attached only when a readable session cookie is present.
// - Tenant source of truth (Phase 071): canonical resolver (?tenant= > subdomain
//   > custom domain > default) — no dead window globals.
// - Error normalization (§2.1/§2.2): every GraphQL error carries a UI_ACTION
//   (`TOAST` | `MODAL` | `RETRY`) so the 5-state UI can route to its ERROR view.
import {
  ApolloClient,
  CombinedGraphQLErrors,
  InMemoryCache,
  ServerError,
  createHttpLink,
} from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { ErrorLink } from '@apollo/client/link/error';
import { TENANT_HEADER, getSessionCookie } from './auth-session';
import { DEFAULT_TENANT_SLUG, resolveTenantIdentifier } from './tenant/tenant-resolver';

export type UiAction = 'TOAST' | 'MODAL' | 'RETRY';

export interface NormalizedApolloError {
  message: string;
  code: string | null;
  uiAction: UiAction;
}

const BASE_DOMAIN = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'omnichannel.com';

function isUiAction(value: unknown): value is UiAction {
  return value === 'TOAST' || value === 'MODAL' || value === 'RETRY';
}

function resolveUiAction(input: { code: string | null; status?: number; explicit?: unknown }): UiAction {
  if (isUiAction(input.explicit)) return input.explicit;
  if (input.status === 401 || input.status === 403) return 'MODAL';
  if (
    input.code === 'UNAUTHENTICATED' ||
    input.code === 'FORBIDDEN' ||
    input.code === 'ACCOUNT_LINK_REQUIRED'
  ) {
    return 'MODAL';
  }
  if (input.status !== undefined) {
    if (input.status === 408 || input.status === 429 || input.status >= 500) return 'RETRY';
    if (input.status >= 400) return 'TOAST';
  }
  if (input.code) return 'TOAST';
  // Network failure / unknown transport error: show fallback with Retry (§2.2).
  return 'RETRY';
}

/**
 * Normalize an Apollo/network error to the Phase 004 §2.1 UI action contract.
 * Server-supplied `UI_ACTION`/`uiAction` extensions win; otherwise derive it.
 */
export function normalizeApolloError(error: unknown): NormalizedApolloError {
  if (CombinedGraphQLErrors.is(error)) {
    const first = error.errors[0];
    const extensions = first?.extensions;
    const code = typeof extensions?.['code'] === 'string' ? extensions['code'] : null;
    const explicit = extensions?.['UI_ACTION'] ?? extensions?.['uiAction'];
    return {
      message: first?.message ?? error.message,
      code,
      uiAction: resolveUiAction({ code, explicit }),
    };
  }
  if (ServerError.is(error)) {
    const code =
      error.statusCode === 401 ? 'UNAUTHENTICATED' : error.statusCode === 403 ? 'FORBIDDEN' : null;
    return {
      message: error.message,
      code,
      uiAction: resolveUiAction({ code, status: error.statusCode }),
    };
  }
  return {
    message: error instanceof Error ? error.message : 'Unexpected error',
    code: null,
    uiAction: 'RETRY',
  };
}

function resolveClientTenantId(): string {
  if (typeof window === 'undefined') return DEFAULT_TENANT_SLUG;
  return resolveTenantIdentifier({
    hostname: window.location.hostname,
    queryTenant: new URLSearchParams(window.location.search).get('tenant'),
    baseDomain: BASE_DOMAIN,
  });
}

const httpLink = createHttpLink({
  uri: process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT || '/api/graphql',
  credentials: 'same-origin',
});

const authLink = setContext((_, { headers }) => {
  const token = typeof window !== 'undefined' ? getSessionCookie() : null;
  const tenantId = resolveClientTenantId();
  return {
    headers: {
      ...headers,
      [TENANT_HEADER]: tenantId,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  };
});

const uiActionLink = new ErrorLink(({ error }) => {
  if (CombinedGraphQLErrors.is(error)) {
    for (const graphQLError of error.errors) {
      const extensions = graphQLError.extensions;
      const code = typeof extensions?.['code'] === 'string' ? extensions['code'] : null;
      const uiAction = resolveUiAction({
        code,
        explicit: extensions?.['UI_ACTION'] ?? extensions?.['uiAction'],
      });
      // GraphQLFormattedError types extensions as readonly, but the parsed wire
      // object is mutable; replace it with a normalized copy carrying UI_ACTION.
      (graphQLError as { extensions?: Record<string, unknown> }).extensions = {
        ...(extensions ?? {}),
        UI_ACTION: uiAction,
      };
    }
    return;
  }
  const normalized = normalizeApolloError(error);
  if (error instanceof Error) {
    (error as Error & { uiAction?: UiAction }).uiAction = normalized.uiAction;
  }
});

export const apolloClient = new ApolloClient({
  link: authLink.concat(uiActionLink).concat(httpLink),
  cache: new InMemoryCache(),
});
