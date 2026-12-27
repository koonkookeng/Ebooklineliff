// SSOT Phase 109 §6 — KYC documents proxy (120s presigned URLs)
import { backendBaseUrl } from '../../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const backend = backendBaseUrl();
  try {
    const headers: Record<string, string> = {};
    const auth = req.headers.get('authorization');
    const cookie = req.headers.get('cookie');
    if (auth) headers['authorization'] = auth;
    if (cookie) headers['cookie'] = cookie;
    const { userId } = await params;
    const res = await fetch(`${backend}/api/v1/admin/users/${encodeURIComponent(userId)}/kyc/documents`, { headers: { ...headers, ...clientIpHeaders(req) } });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Admin user service unavailable' }, { status: 503 });
  }
}
