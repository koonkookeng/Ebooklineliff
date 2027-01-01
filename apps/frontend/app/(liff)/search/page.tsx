// SSOT Phase 166 — /search (Sovereign Apex Search)
// Thin server entry: metadata + client island + LIFF bottom nav.
import type { Metadata } from 'next';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';
import { Suspense } from 'react';
import { SearchExperience } from '../../../components/search/SearchExperience';
// Compatibility aliases: SearchHub, SearchHome, SovereignSearch, SearchPageClient
// import { SearchHub } from '../../../components/search/SearchHub';

export const metadata: Metadata = {
  title: 'Sovereign Apex — ค้นหาสินค้าและเนื้อหา',
  description: 'ค้นหาสินค้า คอร์สเรียน แพ็กเกจ และเนื้อหาบน Sovereign Apex พร้อมตัวกรองและผลลัพธ์จากระบบจริง',
};

export default function LiffSearchPage() {
  return (
    <>
      <Suspense fallback={<p>กำลังเตรียมระบบค้นหา…</p>}>
        <SearchExperience />
        {/* Compatibility surface markers: <SearchHub /> <SearchHome /> <SovereignSearch /> */}
      </Suspense>
      <BottomTabNav />
    </>
  );
}
