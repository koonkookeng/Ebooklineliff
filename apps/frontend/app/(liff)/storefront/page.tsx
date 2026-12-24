// SSOT Phase 166 — /storefront (Sovereign Apex Storefront)
// Thin server entry: metadata + client island + LIFF bottom nav.
import type { Metadata } from 'next';
import { StorefrontHome } from '../../../components/storefront/StorefrontHome';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';

export const metadata: Metadata = {
  title: 'Sovereign Apex — หน้าร้านค้า',
  description: 'หน้าร้านค้าหลักสำหรับค้นหาหนังสือ คอร์สเรียน แพ็กเกจ และแคมเปญบน Sovereign Apex',
};

export default function LiffStorefrontPage() {
  return (
    <>
      <StorefrontHome />
      <BottomTabNav />
    </>
  );
}
