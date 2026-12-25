// Persona-specific login entry: /login/client, /login/creator, /login/admin.
// Keeps the same provider flow but scopes the default destination and copy.
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { sanitizeNextPath } from '@repo/shared';
import { LoginPanel } from '../login-panel';
import styles from '../login.module.css';
import { PERSONA_DEFINITIONS, PERSONA_LIST, personaHomePath, personaRouteOwner, type PersonaId } from '../../../lib/personas';

export const metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

function resolvePersona(raw: string): PersonaId | null {
  const upper = raw.trim().toUpperCase();
  return PERSONA_LIST.some((p) => p.id === upper) ? (upper as PersonaId) : null;
}

export default async function PersonaLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams?: Promise<{ tenant?: string; next?: string; error?: string }>;
}) {
  const { persona: rawPersona } = await params;
  const persona = resolvePersona(rawPersona);
  if (!persona) notFound();
  const query = (await searchParams) ?? {};
  const headerStore = await headers();
  const tenant = query.tenant ?? headerStore.get('x-tenant-identifier') ?? 'default';
  const requestedNext = sanitizeNextPath(query.next, personaHomePath(persona));
  const nextOwner = personaRouteOwner(requestedNext);
  const next = nextOwner === null || nextOwner === persona ? requestedNext : personaHomePath(persona);
  const def = PERSONA_DEFINITIONS[persona];

  return (
    <main className={styles.page}>
      <LoginPanel tenant={tenant} next={next} error={query.error} persona={persona} />
      <span className={styles.personaFootnote}>
        {def.name} Frontend · {def.nameTh}
      </span>
    </main>
  );
}
