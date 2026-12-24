// SSOT Phase 153 §2.1 Task 153.04 — Admin receiving bank console page.
// Canonical: apps/frontend/app/(admin)/finance/receiving-banks/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ReceivingBankManager } from '@/components/finance/ReceivingBankManager';
import { SovereignFrame } from '@/components/dashboard/SovereignFrame';
import st from '@/components/dashboard/dashboard.module.css';

function ReceivingBanksInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  return (
    <SovereignFrame
      kicker="Admin Finance"
      title="บัญชีรับเงิน"
      subtitle="จัดการบัญชีธนาคารปลายทางสำหรับรับชำระเงิน พร้อมสถานะและการตรวจสอบ"
      nav={[
        { href: `/finance/receiving-banks?tenant=${encodeURIComponent(tenant)}`, label: 'บัญชีรับเงิน' },
        { href: `/finance/slip-review?tenant=${encodeURIComponent(tenant)}`, label: 'ตรวจสลิป' },
        { href: `/admin/finance/clearing?tenant=${encodeURIComponent(tenant)}`, label: 'คิวเคลียร์' },
        { href: `/financial-clearinghouse?tenant=${encodeURIComponent(tenant)}`, label: 'Clearinghouse' },
        { href: `/admin/reconciliation?tenant=${encodeURIComponent(tenant)}`, label: 'กระทบยอด' },
      ]}
    >
      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>Receiving Bank Manager</h2><p className={st.panelSub}>Tenant: <span className={st.mono}>{tenant}</span></p></div></div>
        <div className={st.panelBody}><ReceivingBankManager tenant={tenant} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function ReceivingBanksPage() {
  return (
    <Suspense fallback={null}>
      <ReceivingBanksInner />
    </Suspense>
  );
}
