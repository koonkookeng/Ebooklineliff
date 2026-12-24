// SSOT Phase 166 — /catalog (Sovereign Apex Catalog)
// Thin server entry: metadata + client island + LIFF bottom nav.
import type { Metadata } from 'next';
import { CatalogHome } from '../../../components/catalog/CatalogHome';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';

export const metadata: Metadata = {
  title: 'Sovereign Apex — แคตตาล็อกสินค้า',
  description: 'แคตตาล็อกสินค้าและบริการสำหรับค้นหา ตัวกรอง และเลือกซื้อบน Sovereign Apex',
};

export default function LiffCatalogPage() {
  return (
    <>
      <CatalogHome />
      <BottomTabNav />
    </>
  );
}
