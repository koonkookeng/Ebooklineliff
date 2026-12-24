// SSOT Phase 166 — /checkout/payment (Sovereign Apex redesign)
// Thin server entry: reads query context and mounts the client island.
// Real wiring (QR generation/status + slip verification) lives in PaymentClient.
import { PaymentClient } from './payment-client';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pick(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? '' : v ?? '';
}

export default async function CheckoutPaymentPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const orderId = pick(params.orderId).trim();
  const tenantId = (pick(params.tenantId) || pick(params.tenant) || 'default').trim();
  const amountRaw = pick(params.amount).trim();
  const amount = Number(amountRaw);

  return (
    <PaymentClient
      orderId={orderId}
      tenantId={tenantId}
      amount={Number.isFinite(amount) ? amount : 0}
    />
  );
}
