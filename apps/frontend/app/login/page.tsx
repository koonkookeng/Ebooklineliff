// SSOT Phase 131 §6.9 — Web sign-in entry (LINE / Google / Email + optional QR)
// Canonical: apps/frontend/app/login/page.tsx
// Persona-aware: ?persona=client|creator|admin picks the matching frontend
// entry and default post-login destination.
import { headers } from 'next/headers';
import { sanitizeNextPath } from '@repo/shared';
import { LoginPanel } from './login-panel';
import styles from './login.module.css';
import { normalizePersona, personaHomePath, personaRouteOwner } from '../../lib/personas';

export const metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ tenant?: string; next?: string; error?: string; persona?: string }>;
}) {
  const params = (await searchParams) ?? {};
  const headerStore = await headers();
  const tenant = params.tenant ?? headerStore.get('x-tenant-identifier') ?? 'default';
  const persona = normalizePersona(params.persona);
  const defaultNext = params.persona ? personaHomePath(persona) : '/';
  const requestedNext = sanitizeNextPath(params.next, defaultNext);
  const nextOwner = personaRouteOwner(requestedNext);
  const next =
    params.persona && nextOwner !== null && nextOwner !== persona ? defaultNext : requestedNext;
  const error = params.error;

  return (
    <main className={styles.page}>
      <LoginPanel tenant={tenant} next={next} error={error} persona={persona} />
    </main>
  );
}
