// SSOT Phase 167 D13 — /offline fallback route (public, cached by SW)
// Canonical: apps/frontend/app/offline/page.tsx
import type { Metadata } from 'next';
import { OfflineFallbackView } from '../../components/app-shell/OfflineFallbackView';

export const metadata: Metadata = {
  title: 'ออฟไลน์ — Omni-Apex',
  description: 'หน้าสำรองเมื่อไม่มีการเชื่อมต่อเครือข่าย พร้อมรายการหน้าที่แคชไว้ให้ใช้งาน',
};

export default function OfflinePage() {
  return <OfflineFallbackView />;
}
