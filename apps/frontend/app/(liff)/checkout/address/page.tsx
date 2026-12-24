// SSOT Phase 032 Task 7 / screenshot group 3 — LIFF shipping address
// Canonical: apps/frontend/app/(liff)/checkout/address/page.tsx
// Thin entry: delegates to the polished AddressScreen (GPS autofill + local draft, PDPA-safe).
'use client';

import { AddressScreen } from '../../../../components/checkout/address-screen';

export default function LiffAddressPage() {
  return <AddressScreen />;
}
