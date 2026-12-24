// SSOT Phase 095 — LIFF social reading page (overlay + drawer host)
// Canonical: apps/frontend/app/(liff)/reader/[productId]/social/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useSocialNotes } from '../../../../../hooks/useSocialNotes';
import { SocialReadingOverlay } from '../../../../../components/reader/SocialReadingOverlay';
import { MarginNoteDrawer } from '../../../../../components/reader/MarginNoteDrawer';
import styles from '../../../../../components/learning/learning.module.css';

function SocialInner() {
  const params = useParams<{ productId: string }>();
  const search = useSearchParams();
  const ebookId = search.get('ebookId') ?? params.productId;
  const pageNumber = Number(search.get('page')) || 1;
  const { status, error, notes, reload } = useSocialNotes(ebookId, pageNumber);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const loading = status === 'LIFF_INIT' || status === 'LOADING';

  return (
    <main className={styles.page} data-ui-state={status}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <Link href={`/reader/${params.productId}?page=${pageNumber}`}>Reader</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>Social Reading</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>Social Reading</h1>
                <p className={styles.subtitle}>โน้ตและไฮไลต์จากเพื่อนนักอ่านบนหน้าที่ {pageNumber} — แชร์ความรู้แบบเคารพ PDPA</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>หน้า {pageNumber}</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/reader/${params.productId}?page=${pageNumber}`}>กลับไปอ่าน</Link>
          </div>
        </div>

        <div className={styles.contentSplit}>
          <div className={styles.stack}>
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>โน้ตจากชุมชน</h2>
                  <p className={styles.panelSub}>เลือกโน้ตเพื่อดูรายละเอียดในแผงด้านข้าง</p>
                </div>
                <button type="button" className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} onClick={() => void reload()}>รีเฟรช</button>
              </div>
              <div className={styles.panelPad}>
                {loading && <p className={styles.muted} aria-busy="true">กำลังโหลดโน้ตเพื่อนนักอ่าน…</p>}
                {status === 'ERROR' && error && (
                  <div className={styles.note} style={{ borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)', color: '#fecaca' }} role="alert">{error}</div>
                )}
                {!loading && status !== 'ERROR' && notes.length === 0 && (
                  <div className={styles.stateBox} style={{ padding: '24px 10px' }}>
                    <div className={styles.stateTitle} style={{ fontSize: 15 }}>ยังไม่มีโน้ตบนหน้านี้</div>
                    <p className={styles.stateText}>เป็นคนแรกที่เพิ่มมุมมองหรือคำถามให้เพื่อนนักอ่าน</p>
                  </div>
                )}
                <div style={{ color: '#d7e3f3' }}>
                  <SocialReadingOverlay notes={notes} loading={loading} onSelect={setSelectedId} />
                </div>
              </div>
            </div>
          </div>

          <div className={styles.stack}>
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>เพิ่ม/ดูโน้ต</h2>
                  <p className={styles.panelSub}>บันทึกโน้ตของคุณสำหรับหน้านี้</p>
                </div>
              </div>
              <div className={styles.panelPad} style={{ color: '#d7e3f3' }}>
                <MarginNoteDrawer ebookId={ebookId} pageNumber={pageNumber} notes={notes} selectedId={selectedId} onCreated={reload} />
              </div>
            </div>
            <div className={styles.note}>
              การแบ่งปันโน้ตเป็นไปตามนโยบายชุมชนและ PDPA ข้อมูลส่วนตัวจะถูกปกปิดตามสิทธิ์ที่ได้รับอนุญาต
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffSocialReadingPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <SocialInner />
    </Suspense>
  );
}
