// SSOT Phase 112 §6/LIFF — creator appeal sheet page (5-state, offline-first)
// Canonical: apps/frontend/app/(liff)/creator/appeals/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppealSheet } from '@/components/moderation/AppealSheet';
import { moderationApi, type ModerationStatusView, type ModerationUiState } from '@/lib/moderation/moderation-client';
import styles from '../../group5.module.css';

function CreatorAppealsInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(tenant)}`;
  const productId = params.get('productId') ?? '';
  const productTitle = params.get('title') ?? productId;
  const [state, setState] = useState<ModerationUiState>('LIFF_INIT');
  const [current, setCurrent] = useState<ModerationStatusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (isActive: () => boolean = () => true) => {
    if (!productId) {
      setError('ไม่พบ productId');
      setState('ERROR');
      return;
    }
    try {
      const live = await moderationApi(tenant).status(productId);
      if (!isActive()) return;
      setCurrent(live);
      setState('IDLE');
    } catch (e) {
      if (!isActive()) return;
      setError(e instanceof Error ? e.message : 'โหลดสถานะไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant, productId]);

  useEffect(() => {
    let alive = true;
    void load(() => alive);
    return () => {
      alive = false;
    };
  }, [load]);

  async function submit(body: { productId: string; appealReason: string; proofDocumentUrls: string[] }): Promise<void> {
    setBusy(true);
    setState('LOADING');
    setError(null);
    try {
      await moderationApi(tenant).submitAppeal(body);
      setState('SUCCESS');
      await load();
      setState('IDLE');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ส่งอุทธรณ์ไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'LIFF_INIT') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดศูนย์อุทธรณ์</p>
            <p className={styles.stateDesc}>กำลังตรวจสอบสถานะการโมเดอเรชันของเนื้อหา</p>
          </div>
        </div>
      </main>
    );
  }

  if (!productId) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <p className={styles.stateTitle}>ไม่พบรายการที่ต้องการอุทธรณ์</p>
            <p className={styles.stateDesc}>ลิงก์นี้ไม่มี productId กรุณาเข้าจากหน้าที่แจ้งสถานะการโมเดอเรชันอีกครั้ง</p>
            <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
              <Link href={`/profile${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>กลับโปรไฟล์</Link>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อซัพพอร์ต</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (state === 'SUCCESS') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard} role="status">
            <p className={styles.stateTitle}>รับเรื่องอุทธรณ์แล้ว</p>
            <p className={styles.stateDesc}>แอดมินจะพิจารณาภายใน 24 ชม. คุณสามารถติดตามสถานะจากหน้านี้ได้</p>
            <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void load()}>รีเฟรชสถานะ</button>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อซัพพอร์ต</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>อุทธรณ์เนื้อหา</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Creator Moderation</p>
            <h1 className={styles.title}>อุทธรณ์การโมเดอเรชันเนื้อหา</h1>
            <p className={styles.subtitle}>ส่งคำชี้แจงและหลักฐานเพื่อขอให้ทีมงานทบทวนการระงับเนื้อหา</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${productId ? styles.badgeEmerald : styles.badgeWarn}`}>{productId ? 'มี Product ID' : 'ไม่มี Product ID'}</span>
            {current?.status ? <span className={styles.badge}>สถานะ: {current.status}</span> : null}
          </div>
        </header>

        {state === 'ERROR' && !current && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
            {error ?? 'เกิดข้อผิดพลาด'}{' '}
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button>
          </div>
        )}
        {state === 'LOADING' && !current && <div className={styles.note}>กำลังโหลด…</div>}
        {state === 'LOADING' && current && <div className={styles.note} role="status">กำลังส่งคำอุทธรณ์ กรุณารอสักครู่…</div>}

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>แบบฟอร์มอุทธรณ์</h2>
                <p className={styles.cardDesc}>สินค้า: <span className={styles.mono}>{productTitle || '—'}</span></p>
              </div>
            </div>
            {(current || state === 'IDLE') && (
              <AppealSheet productId={productId} productTitle={productTitle} current={current} busy={busy} error={error} onSubmit={submit} />
            )}
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>แนวทางการอุทธรณ์</h2>
              <ul className={styles.list} style={{ marginTop: 12 }}>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>อธิบายให้ชัดเจน</span><span className={styles.listRowMeta}>ระบุเหตุผลและบริบทของเนื้อหา</span></span></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>แนบหลักฐานที่เกี่ยวข้อง</span><span className={styles.listRowMeta}>เช่น เอกสารสิทธิ์หรือแหล่งอ้างอิง</span></span></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>รอการพิจารณา</span><span className={styles.listRowMeta}>ทีมงานจะทบทวนโดยไม่เปิดเผยข้อมูลผู้รายงาน</span></span></li>
              </ul>
            </section>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ลิงก์ที่เกี่ยวข้อง</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <Link href={`/support${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">💬</span><span><span className={styles.navLabel}>ซัพพอร์ต</span><span className={styles.navMeta}>สอบถามสถานะการอุทธรณ์</span></span></Link>
                <Link href={`/profile${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">👤</span><span><span className={styles.navLabel}>โปรไฟล์</span><span className={styles.navMeta}>กลับศูนย์บัญชี</span></span></Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffCreatorAppealsPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดศูนย์อุทธรณ์…</p></div></div></main>}>
      <CreatorAppealsInner />
    </Suspense>
  );
}
