// SSOT Phase 166 — /storefront (Sovereign Apex Storefront)
// Thin server entry: metadata + client island + LIFF bottom nav.
// The client island owns the 5-state machine ('LIFF_INIT' → IDLE → LOADING → SUCCESS/ERROR).
import type { Metadata } from 'next';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';
import { StorefrontHome } from '../../../components/storefront/StorefrontHome';

export const metadata: Metadata = {
  title: 'kookoobook — หน้าร้านค้า',
  description: 'หน้าร้านค้าหลักสำหรับค้นหาหนังสือ คอร์สเรียน แพ็กเกจ และแคมเปญบน kookoobook',
};

export default function LiffStorefrontPage() {
  return (
    <>
      <StorefrontHome />
      <BottomTabNav />
    </>
  );
}
