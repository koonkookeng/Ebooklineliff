// SSOT — Persona signup BFF (email + password). Sets the same HttpOnly session
// cookies as the OAuth/email magic-link BFF and returns the safe next path.
import { NextResponse, type NextRequest } from 'next/server';
import { buildContextHeaders } from '../../../../../lib/context-headers';
import { applySessionCookies, normalizePersonaCookie, postToBackend, resolvePostLoginDestination } from '../../../../../lib/auth-cookies';

interface RegisterBody {
  persona?: unknown;
  email?: unknown;
  password?: unknown;
  displayName?: unknown;
  tenant?: unknown;
  inviteCode?: unknown;
  next?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: RegisterBody;
  try {
    body = (await req.json()) as RegisterBody;
  } catch {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  if (typeof body.email !== 'string' || typeof body.password !== 'string' || typeof body.displayName !== 'string') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const persona = typeof body.persona === 'string' ? body.persona.toUpperCase() : 'CLIENT';
  const tenant =
    (typeof body.tenant === 'string' && body.tenant.trim()) ||
    req.headers.get('x-tenant-identifier') ||
    'default';

  try {
    const res = await postToBackend(
      req,
      '/auth/password/register',
      {
        persona,
        email: body.email,
        password: body.password,
        displayName: body.displayName,
        tenant,
        inviteCode: typeof body.inviteCode === 'string' ? body.inviteCode : undefined,
        next: typeof body.next === 'string' ? body.next : undefined,
      },
      buildContextHeaders({ personaType: persona }),
    );
    if (!res.ok) {
      const status = res.status === 409 ? 409 : res.status === 403 ? 403 : res.status === 400 ? 400 : 503;
      const error =
        status === 409 ? 'email_taken' : status === 403 ? 'invite_invalid' : status === 400 ? 'invalid_input' : 'signup_unavailable';
      return NextResponse.json({ error }, { status });
    }
    const session = (await res.json()) as {
      accessToken?: unknown;
      refreshToken?: unknown;
      expiresIn?: unknown;
      next?: unknown;
      user?: unknown;
    };
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string') {
      return NextResponse.json({ error: 'signup_unavailable' }, { status: 502 });
    }
    const out = NextResponse.json(
      {
        ok: true,
        next: resolvePostLoginDestination(req, session.next, normalizePersonaCookie(persona)),
        user: session.user,
      },
      { status: 201 },
    );
    applySessionCookies(out, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: typeof session.expiresIn === 'number' ? session.expiresIn : undefined,
    }, req);
    return out;
  } catch {
    return NextResponse.json({ error: 'signup_unavailable' }, { status: 503 });
  }
}
