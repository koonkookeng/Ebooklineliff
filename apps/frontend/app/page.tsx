// SSOT screenshot/0_home/home.md — Omni-Apex E-Book & Course Storefront Home.
// Canonical: apps/frontend/app/page.tsx
// Server entry: metadata only; the interactive storefront is a thin client island.
import type { Metadata } from 'next';
import { StorefrontHomepage } from '../components/home/StorefrontHomepage';

export const metadata: Metadata = {
  title: 'Omni-Apex Storefront — E-Book & Online Courses',
  description:
    'หน้าร้าน E-Book และคอร์สออนไลน์ Omni-Apex พร้อมชุดสุดคุ้ม ระบบชำระเงินปลอดภัย และตรวจสอบสลิปอัตโนมัติ',
};

export default function Page() {
  return <StorefrontHomepage />;
}
