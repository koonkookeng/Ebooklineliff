// SSOT Phase 166 — /flash-sale (Sovereign Apex Flash Sale)
// Thin server entry: metadata + client island + LIFF bottom nav.
import type { Metadata } from 'next';
import { FlashSaleHub } from '@/components/flash-sale/FlashSaleHub';
import { BottomTabNav } from '@/components/navigation/BottomTabNav';

export const metadata: Metadata = {
  title: 'Sovereign Apex — แฟลชเซลล์แบบจำกัดเวลา',
  description: 'รวมดีล Flash Sale แบบจำกัดเวลา โควตาจำกัด และราคาพิเศษจาก Sovereign Apex',
};

export default function LiffFlashSalePage() {
  return (
    <>
      <FlashSaleHub />
      <BottomTabNav />
    </>
  );
}
