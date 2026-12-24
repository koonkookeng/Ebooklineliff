// SSOT Phase 092 — LIFF AI chat page (drawer host)
// Canonical: apps/frontend/app/(liff)/ai-chat/[productId]/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AiCompanionDrawer } from '../../../../components/ai/AiCompanionDrawer';
import styles from '../../../../components/learning/learning.module.css';

function AiChatInner() {
  const params = useParams<{ productId: string }>();
  const search = useSearchParams();
  const page = Number(search.get('page')) || undefined;
  return (
    <main className={styles.page} data-ui-state="IDLE">
      <div className={styles.shellNarrow}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <Link href={`/reader/${params.productId}`}>Reader</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>AI ผู้ช่วย</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2a4 4 0 0 0-4 4v2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2V6a4 4 0 0 0-4-4Z"/><path d="M9 14h.01M15 14h.01M9 18h6"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>AI ผู้ช่วยเรียนรู้</h1>
                <p className={styles.subtitle}>ถามคำถามจากเนื้อหาที่คุณกำลังอ่านหรือเรียน ระบบตอบตามบริบทของสินค้า {page ? `• หน้า ${page}` : ''}</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>CONTEXT AWARE</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/reader/${params.productId}${page ? `?page=${page}` : ''}`}>กลับไปอ่าน</Link>
          </div>
        </div>

        <div className={styles.grid2}>
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>แชทกับ AI Companion</h2>
                <p className={styles.panelSub}>คำตอบเป็นผู้ช่วยการเรียนรู้ ไม่ใช่คำแนะนำทางกฎหมาย/การเงิน</p>
              </div>
            </div>
            <div className={styles.panelPad} style={{ color: '#d7e3f3', minHeight: 320 }}>
              <AiCompanionDrawer productId={params.productId} currentPage={page} title="AI Chat" />
            </div>
          </div>
          <div className={styles.stack}>
            <div className={styles.panel}>
              <div className={styles.panelHeader}><h2 className={styles.panelTitle}>บริบทการเรียน</h2></div>
              <div className={styles.panelPad}>
                <div className={styles.list} style={{ gap: 0 }}>
                  <div className={styles.listRow} style={{ paddingLeft: 0, paddingRight: 0 }}>
                    <span className={styles.muted}>สินค้า</span>
                    <span style={{ fontSize: 13, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{params.productId}</span>
                  </div>
                  <div className={styles.listRow} style={{ paddingLeft: 0, paddingRight: 0 }}>
                    <span className={styles.muted}>ตำแหน่ง</span>
                    <span style={{ fontSize: 13 }}>{page ? `หน้า ${page}` : 'ไม่ระบุหน้า'}</span>
                  </div>
                </div>
                <div className={styles.note} style={{ marginTop: 12 }}>
                  AI ใช้ข้อมูลเนื้อหาที่อนุญาตตามสิทธิ์ของคุณเท่านั้น และเคารพนโยบาย PDPA ของแพลตฟอร์ม
                </div>
              </div>
            </div>
            <div className={styles.panel}>
              <div className={styles.panelPad}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>ทางลัด</div>
                <div className={styles.linkRow} style={{ marginTop: 0 }}>
                  <Link className={styles.navLink} href={`/reader/${params.productId}`}>Reader</Link>
                  <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
                  <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffAiChatPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <AiChatInner />
    </Suspense>
  );
}
