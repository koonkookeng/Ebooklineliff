// SSOT Phase 017 §6 — Top-up bonus preview proxy
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  try {
    const body = await req.json();
    const res = await fetch(`${backend}/api/v1/wallet/topup/preview-bonus`, {
      method: 'POST',
      headers: { ...clientIpHeaders(req), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Wallet service unavailable' }, { status: 503 });
  }
}
