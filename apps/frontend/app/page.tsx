// SSOT screenshot/1_hub/hub.md + Phase 166 §6 A1 — Hub entry page.
// Canonical: apps/frontend/app/page.tsx
// Server component: metadata only; the interactive hub is a client island.
import type { Metadata } from 'next';
import { HubWorkspace } from '../components/hub/HubWorkspace';

export const metadata: Metadata = {
  title: 'Sovereign Apex Ecosystem Hub',
  description: 'ศูนย์รวมระบบ E-Commerce, E-Book, E-Learning และ Social Commerce สำหรับ Web App และ LINE Mini App',
};

export default function Page() {
  return <HubWorkspace />;
}
