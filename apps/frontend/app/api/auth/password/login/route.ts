// SSOT — Persona password login BFF. Same HttpOnly cookie contract as the
// OAuth / magic-link flows; the UI never touches tokens.
import { NextResponse, type NextRequest } from 'next/server';
import { resolveRoleLanding } from '@repo/shared';
import { buildContextHeaders } from '../../../../../lib/context-headers';
import { applySessionCookies, normalizePersonaCookie, postToBackend, resolvePostLoginDestination } from '../../../../../lib/auth-cookies';

interface LoginBody {
  persona?: unknown;
  email?: unknown;
  password?: unknown;
  tenant?: unknown;
  next?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: LoginBody;
  try {
    body = (await req.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  if (typeof body.email !== 'string' || typeof body.password !== 'string') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const persona = typeof body.persona === 'string' ? body.persona.toUpperCase() : undefined;
  const tenant =
    (typeof body.tenant === 'string' && body.tenant.trim()) ||
    req.headers.get('x-tenant-identifier') ||
    'default';

  try {
    const res = await postToBackend(
      req,
      '/auth/password/login',
      {
        persona,
        email: body.email,
        password: body.password,
        tenant,
        next: typeof body.next === 'string' ? body.next : undefined,
      },
      buildContextHeaders({ personaType: persona ?? 'BUYER' }),
    );
    if (!res.ok) {
      const status = res.status === 401 ? 401 : res.status === 403 ? 403 : res.status === 400 ? 400 : 503;
      const error =
        status === 401
          ? 'invalid_credentials'
          : status === 403
            ? 'forbidden'
            : status === 400
              ? 'invalid_input'
              : 'login_unavailable';
      return NextResponse.json({ error }, { status });
    }
    const session = (await res.json()) as {
      accessToken?: unknown;
      refreshToken?: unknown;
      expiresIn?: unknown;
      next?: unknown;
      user?: { role?: string | null } | null;
    };
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string') {
      return NextResponse.json({ error: 'login_unavailable' }, { status: 502 });
    }
    const sessionPersona = normalizePersonaCookie(persona);
    const destination = sessionPersona
      ? resolvePostLoginDestination(req, session.next, sessionPersona)
      : resolveRoleLanding(session.user?.role, session.next);
    const out = NextResponse.json(
      {
        ok: true,
        next: destination,
        user: session.user,
      },
      { status: 200 },
    );
    applySessionCookies(out, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: typeof session.expiresIn === 'number' ? session.expiresIn : undefined,
    }, req);
    return out;
  } catch {
    return NextResponse.json({ error: 'login_unavailable' }, { status: 503 });
  }
}
