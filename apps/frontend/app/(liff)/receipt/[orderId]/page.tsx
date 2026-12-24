// SSOT screenshot/allpage.md group 3 (/receipt/[orderId]) + Phase 166 design system.
// Canonical: apps/frontend/app/(liff)/receipt/[orderId]/page.tsx
// Thin server shell: reads route + tenant accent from query, mounts client island.
// Receipt data wiring (fetchReceiptDetail/requestReceipt) lives in the client.
import { ReceiptClient } from './receipt-client';

interface ReceiptPageProps {
  params: Promise<{ orderId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default async function LiffReceiptPage({ params, searchParams }: ReceiptPageProps) {
  const { orderId } = await params;
  const sp = (await searchParams) ?? {};
  const accent = first(sp.color);

  return <ReceiptClient orderId={orderId} accent={accent} />;
}
