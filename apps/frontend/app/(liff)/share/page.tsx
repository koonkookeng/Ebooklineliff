// SSOT Phase 166 — /share (Sovereign Apex Share & Referral Studio)
// Thin server entry: metadata + client island + LIFF bottom nav.
import type { Metadata } from 'next';
import { ShareStudio } from '../../../components/share/ShareStudio';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';

export const metadata: Metadata = {
  title: 'Sovereign Apex — ศูนย์สร้างและจัดการลิงก์แชร์',
  description: 'สร้างและจัดการลิงก์แชร์ ส่งต่อผ่าน LINE ดาวน์โหลด QR และตรวจทาน Attribution บน Sovereign Apex',
};

export default function LiffSharePage() {
  return (
    <>
      <ShareStudio />
      <BottomTabNav />
    </>
  );
}
