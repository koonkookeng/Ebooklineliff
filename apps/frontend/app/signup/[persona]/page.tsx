// Persona-specific signup entry: /signup/client, /signup/creator, /signup/admin.
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { sanitizeNextPath } from '@repo/shared';
import { SignupPanel } from '../signup-panel';
import { PERSONA_LIST, personaHomePath, personaRouteOwner, type PersonaId } from '../../../lib/personas';

export const metadata = {
  title: 'สมัครสมาชิก',
  robots: { index: false, follow: false },
};

function resolvePersona(raw: string): PersonaId | null {
  const upper = raw.trim().toUpperCase();
  return PERSONA_LIST.some((p) => p.id === upper) ? (upper as PersonaId) : null;
}

export default async function PersonaSignupPage({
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

  return <SignupPanel persona={persona} tenant={tenant} next={next} error={query.error} />;
}
