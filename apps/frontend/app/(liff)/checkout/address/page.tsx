// SSOT Phase 032 Task 7 / screenshot group 3 — LIFF shipping address
// Canonical: apps/frontend/app/(liff)/checkout/address/page.tsx
// Thin server entry: mounts the polished AddressScreen client island
// (GPS autofill + local draft, PDPA-safe).
import { AddressScreen } from '../../../../components/checkout/address-screen';

export default function CheckoutAddressPage() {
  return <AddressScreen />;
}
