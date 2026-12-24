// SSOT Phase 082 Task 6 — "ศูนย์ภาษีและเอกสาร 50 ทวิ ของฉัน" (5-state)
// Canonical: apps/frontend/app/(liff)/tax/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTaxCenter } from '../../../hooks/useTaxCenter';
import { TaxSummaryCard } from '../../../components/tax/TaxSummaryCard';
import { TawiCertificateCard } from '../../../components/tax/TawiCertificateCard';
import { taxApi } from '../../../lib/tax/tax-client';
import styles from '../group5.module.css';

function TaxCenterInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const year = Number(params.get('year')) || new Date().getFullYear();
  const { status, error, summary, certificates, retry } = useTaxCenter(slug, year);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setProfileMsg(null);
    try {
      const res = await fetch(`/api/v1/tax/profile?tenant=${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payerType: String(fd.get('payerType') || 'INDIVIDUAL'),
          taxId: String(fd.get('taxId') || ''),
          fullNameOrCompanyName: String(fd.get('name') || ''),
          address: String(fd.get('address') || ''),
        }),
      });
      if (!res.ok) throw new Error(`profile ${res.status}`);
      setProfileMsg('บันทึกข้อมูลภาษีแล้ว');
      retry();
    } catch (err) {
      setProfileMsg(`ERROR: ${(err as Error).message}`);
    }
  }

  if (status === 'LIFF_INIT' || status === 'LOADING') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดศูนย์ภาษี</p>
            <p className={styles.stateDesc}>กำลังตรวจสอบข้อมูลผู้เสียภาษีและเอกสาร 50 ทวิ</p>
          </div>
        </div>
      </main>
    );
  }

  if (status === 'ERROR' || (!summary && certificates.length === 0)) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <header className={styles.topBar}>
            <div>
              <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>ภาษี</span></div>
              <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Tax Center</p>
              <h1 className={styles.title}>ศูนย์ภาษีและเอกสาร 50 ทวิ</h1>
              <p className={styles.subtitle}>กรอกข้อมูลภาษีเพื่อให้ระบบออกเอกสารได้ถูกต้องเมื่อมีการถอนเงิน</p>
            </div>
          </header>

          <div className={styles.grid2}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>ข้อมูลผู้เสียภาษี</h2>
                  <p className={styles.cardDesc}>{error ?? 'กรุณาอัปเดตข้อมูลบัตรประชาชน/เลขผู้เสียภาษี'}</p>
                </div>
              </div>
              <form onSubmit={saveProfile} className={styles.formStack}>
                <label className={styles.field}>
                  <span className={styles.label}>ประเภทผู้เสียภาษี</span>
                  <select name="payerType" defaultValue="INDIVIDUAL" className={styles.select}>
                    <option value="INDIVIDUAL">บุคคลธรรมดา</option>
                    <option value="JURISTIC_PERSON">นิติบุคคล</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>เลขผู้เสียภาษี (13 หลัก)</span>
                  <input name="taxId" placeholder="เลขผู้เสียภาษี 13 หลัก" required minLength={10} maxLength={13} inputMode="numeric" className={styles.input} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>ชื่อ-นามสกุล / ชื่อนิติบุคคล</span>
                  <input name="name" placeholder="ชื่อ-นามสกุล / บริษัท" required minLength={2} className={styles.input} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>ที่อยู่สำหรับออกเอกสาร</span>
                  <input name="address" placeholder="ที่อยู่" required minLength={5} className={styles.input} />
                </label>
                <div className={styles.actionRow}>
                  <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>บันทึกข้อมูลภาษี</button>
                  <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={retry}>ลองใหม่</button>
                </div>
              </form>
              {profileMsg && <p className={profileMsg.startsWith('ERROR') ? `${styles.note} ${styles.noteDanger}` : styles.note} role="status" style={{ marginTop: 12 }}>{profileMsg}</p>}
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>หมายเหตุ</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <div className={styles.note}>ข้อมูลนี้ใช้สำหรับออกหนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) เท่านั้น</div>
                <div className={styles.noteWarn + ' ' + styles.note}>ตรวจสอบชื่อและเลขผู้เสียภาษีให้ถูกต้องก่อนบันทึก</div>
                <Link href={`/support${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">💬</span>
                  <span><span className={styles.navLabel}>ต้องการความช่วยเหลือ</span><span className={styles.navMeta}>ติดต่อทีมงานเรื่องเอกสารภาษี</span></span>
                </Link>
              </div>
            </section>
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
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>ภาษี</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Tax Center</p>
            <h1 className={styles.title}>ศูนย์ภาษีของฉัน</h1>
            <p className={styles.subtitle}>สรุปข้อมูลภาษีและดาวน์โหลดหนังสือรับรอง 50 ทวิ ประจำปี {year}</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>ปีภาษี {year}</span>
            <span className={styles.badge}>{certificates.length} เอกสาร</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <div className={styles.stack}>
            {summary && <section className={styles.card}><TaxSummaryCard summary={summary} /></section>}

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>เอกสาร 50 ทวิ</h2>
                  <p className={styles.cardDesc}>เอกสารจะออกอัตโนมัติเมื่อมีการถอนเงินที่เข้าเงื่อนไข</p>
                </div>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost}`}
                  onClick={() => {
                    void taxApi(slug).summary(year).catch(() => null);
                    retry();
                  }}
                >
                  รีเฟรช
                </button>
              </div>
              {certificates.length === 0 ? (
                <div className={styles.note}>ยังไม่มีใบ 50 ทวิ — เอกสารจะออกอัตโนมัติเมื่อมีการถอนเงิน</div>
              ) : (
                <div className={styles.stack}>
                  {certificates.map((c) => (
                    <TawiCertificateCard key={c.id} slug={slug} cert={c} />
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className={styles.stack}>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ลิงก์ที่เกี่ยวข้อง</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <Link href={`/profile${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">👤</span><span><span className={styles.navLabel}>โปรไฟล์</span><span className={styles.navMeta}>กลับไปศูนย์บัญชี</span></span></Link>
                <Link href={`/affiliate${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">🤝</span><span><span className={styles.navLabel}>Affiliate Hub</span><span className={styles.navMeta}>ดูรายได้พาร์ทเนอร์</span></span></Link>
                <Link href={`/support${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">💬</span><span><span className={styles.navLabel}>ซัพพอร์ต</span><span className={styles.navMeta}>สอบถามเรื่องเอกสารภาษี</span></span></Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffTaxPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดศูนย์ข้อมูลภาษี…</p></div></div></main>}>
      <TaxCenterInner />
    </Suspense>
  );
}
