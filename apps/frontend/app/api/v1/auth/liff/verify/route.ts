import { NextRequest, NextResponse } from 'next/server';
import {
  applySessionCookies,
  backendBaseUrl,
  isSecureRequest,
  sessionCookieNameFor,
} from '../../../../../../lib/auth-cookies';
import { clientIpHeaders } from '@/lib/client-ip';

const ACCESS_MAX_AGE_SEC = 15 * 60;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.text();
  try {
    const res = await fetch(`${backendBaseUrl()}/api/v1/auth/liff/verify`, {
      method: 'POST',
      headers: { ...clientIpHeaders(req), 'Content-Type': 'application/json' },
      body,
      cache: 'no-store',
    });
    const data = await res.text();
    const out = new NextResponse(data, {
      status: res.status,
      headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json' },
    });
    if (res.ok) {
      try {
        const parsed = JSON.parse(data) as {
          accessToken?: string;
          refreshToken?: string;
          expiresIn?: number;
        };
        if (
          typeof parsed.accessToken === 'string' &&
          typeof parsed.refreshToken === 'string'
        ) {
          applySessionCookies(
            out,
            {
              accessToken: parsed.accessToken,
              refreshToken: parsed.refreshToken,
              expiresIn:
                typeof parsed.expiresIn === 'number' ? parsed.expiresIn : ACCESS_MAX_AGE_SEC,
            },
            req,
          );
        } else if (typeof parsed.accessToken === 'string') {
          out.cookies.set(sessionCookieNameFor(req), parsed.accessToken, {
            httpOnly: true,
            secure: isSecureRequest(req),
            sameSite: 'strict',
            path: '/',
            maxAge: typeof parsed.expiresIn === 'number' ? parsed.expiresIn : ACCESS_MAX_AGE_SEC,
          });
        }
      } catch {
        // ignore parse errors; response already forwarded
      }
    }
    return out;
  } catch {
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 });
  }
}
