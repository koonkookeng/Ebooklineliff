// SSOT Phase 166 — /campaigns (Sovereign Apex Campaigns & Coupons)
// Thin server entry: metadata + client island + LIFF bottom nav.
import type { Metadata } from 'next';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';
import { CampaignsHub } from '@/components/campaigns/CampaignsHub';

export const metadata: Metadata = {
  title: 'Sovereign Apex — แคมเปญและคูปอง',
  description: 'รวมแคมเปญ คูปอง และสิทธิพิเศษที่เปิดใช้งานอยู่บน Sovereign Apex',
};

export default function LiffCampaignsPage() {
  return (
    <>
      <CampaignsHub />
      <BottomTabNav />
    </>
  );
}
