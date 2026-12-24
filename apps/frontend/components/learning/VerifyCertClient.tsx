'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './verify-cert.module.css';

type CertState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface CertData {
  isValid: boolean;
  certificateNo?: string;
  recipientName?: string;
  courseTitle?: string;
  issuedAt?: string;
  digitalSignatureHash?: string;
  message?: string;
}

async function fetchCertData(id: string): Promise<CertData | null> {
  try {
    const res = await fetch(`/api/certificate/verify?certNo=${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as CertData;
  } catch {
    return null;
  }
}

function formatIssuedAt(value?: string): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function CrestIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="5" />
      <path d="M8.21 13.89 7 23l5-3 5 3-1.21-9.12" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" d="M12 7v5m0 4h.01" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg className={styles.spinner} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function VerifyCertClient({ id }: { id: string }) {
  const [state, setState] = useState<CertState>('LIFF_INIT');
  const [data, setData] = useState<CertData | null>(null);

  const load = useCallback(async () => {
    setState('LOADING');
    const result = await fetchCertData(id);
    setData(result);
    setState(result ? 'SUCCESS' : 'ERROR');
  }, [id]);

  useEffect(() => {
    // LIFF_INIT -> auto verify (preserve real wiring / behavior)
    void load();
  }, [load]);

  const showLoading = state === 'LIFF_INIT' || state === 'LOADING';
  const showIdle = state === 'IDLE';
  const showError = state === 'ERROR';
  const showSuccess = state === 'SUCCESS' && data !== null;

  return (
    <main className={styles.page} data-ui-state={state}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span className={styles.breadcrumbCurrent}>ตรวจสอบใบรับรอง</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={`${styles.crest} ${styles.crestGold}`} aria-hidden="true">
                <CrestIcon />
              </div>
              <div>
                <p className={styles.kicker}>CERTIFICATE VERIFICATION</p>
                <h1 className={styles.title}>ตรวจสอบใบรับรองดิจิทัล</h1>
                <p className={styles.subtitle}>
                  ตรวจสอบความถูกต้องของใบรับรองจากเลขที่อ้างอิงและลายเซ็นดิจิทัล
                  เพื่อความมั่นใจของผู้เรียนและผู้ตรวจสอบ
                </p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeGold}`}>SOVEREIGN TRUST</span>
            {showSuccess ? (
              <span className={`${styles.badge} ${data.isValid ? styles.badgeEmerald : styles.badgeDanger}`}>
                {data.isValid ? 'VERIFIED' : 'INVALID'}
              </span>
            ) : null}
          </div>
        </div>

        <div className={styles.grid}>
          <section className={styles.panel} aria-labelledby="verify-result-title">
            <div className={styles.panelHeader}>
              <div>
                <h2 id="verify-result-title" className={styles.panelTitle}>ผลการตรวจสอบ</h2>
                <p className={styles.panelSub}>
                  Certificate No: <span className={styles.mono}>{data?.certificateNo ?? id}</span>
                </p>
              </div>
              {showSuccess ? (
                <span className={`${styles.badge} ${data.isValid ? styles.badgeEmerald : styles.badgeDanger}`}>
                  {data.isValid ? 'VERIFIED' : 'INVALID'}
                </span>
              ) : null}
            </div>

            <div className={styles.panelPad}>
              {showLoading ? (
                <div aria-busy="true" aria-live="polite">
                  <div className={styles.skeletonStack}>
                    <div className={styles.skeleton} style={{ height: 72, width: '100%' }} />
                    <div className={styles.skeleton} style={{ height: 14, width: '52%' }} />
                    <div className={styles.skeleton} style={{ height: 14, width: '78%' }} />
                    <div className={styles.skeleton} style={{ height: 14, width: '64%' }} />
                    <div className={styles.skeleton} style={{ height: 14, width: '88%' }} />
                  </div>
                  <p className={styles.loadingLabel}>
                    <span className={styles.loadingRow}>
                      <Spinner />
                      <span>กำลังตรวจสอบใบรับรองจากระบบ…</span>
                    </span>
                  </p>
                </div>
              ) : null}

              {showIdle ? (
                <div className={styles.stateBox}>
                  <div className={`${styles.stateIcon} ${styles.stateIconIdle}`} aria-hidden="true">
                    <CrestIcon />
                  </div>
                  <p className={styles.stateTitle}>พร้อมตรวจสอบใบรับรอง</p>
                  <p className={styles.stateText}>
                    ระบบพร้อมตรวจสอบเลขที่อ้างอิงใบรับรองนี้กับข้อมูลจาก Sovereign Apex
                  </p>
                  <div className={styles.actions} style={{ justifyContent: 'center' }}>
                    <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void load()}>
                      ตรวจสอบใบรับรอง
                    </button>
                  </div>
                </div>
              ) : null}

              {showError ? (
                <div className={styles.stateBox} role="alert">
                  <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">!</div>
                  <h2 className={styles.stateTitle}>ตรวจสอบใบรับรองไม่สำเร็จ</h2>
                  <p className={styles.stateText}>
                    ไม่สามารถยืนยันข้อมูลได้ในขณะนี้ หรือไม่พบใบรับรองเลขที่นี้ในระบบ
                    กรุณาตรวจสอบเลขที่อ้างอิงอีกครั้งหรือลองใหม่ภายหลัง
                  </p>
                  <div className={styles.actions} style={{ justifyContent: 'center' }}>
                    <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void load()}>
                      ลองตรวจสอบอีกครั้ง
                    </button>
                    <Link href="/library" className={`${styles.btn} ${styles.btnGhost}`}>
                      กลับคลังของฉัน
                    </Link>
                  </div>
                </div>
              ) : null}

              {showSuccess ? (
                <div>
                  <div className={styles.verdict} data-valid={data.isValid ? 'true' : 'false'} aria-live="polite">
                    <div className={styles.verdictIcon} aria-hidden="true">
                      {data.isValid ? <CheckIcon /> : <AlertIcon />}
                    </div>
                    <div>
                      <p className={styles.verdictTitle}>
                        {data.isValid ? 'ใบรับรองนี้ถูกต้องและตรวจสอบได้จากระบบ' : 'ไม่พบใบรับรองนี้ หรือใบรับรองไม่ถูกต้อง'}
                      </p>
                      <p className={styles.verdictText}>
                        {data.isValid
                          ? 'ข้อมูลใบรับรองตรงกับบันทึกที่ออกโดยระบบ และสามารถใช้เป็นหลักฐานอ้างอิงการตรวจสอบได้'
                          : 'ระบบไม่สามารถยืนยันความถูกต้องของใบรับรองนี้จากเลขที่อ้างอิงที่ระบุ'}
                        {data.message ? ` — ${data.message}` : ''}
                      </p>
                    </div>
                  </div>

                  <dl className={styles.metaList}>
                    <div className={styles.metaRow}>
                      <dt className={styles.metaLabel}>เลขที่ใบรับรอง</dt>
                      <dd className={styles.metaValue}><span className={styles.mono}>{data.certificateNo ?? id}</span></dd>
                    </div>
                    {data.recipientName ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaLabel}>ชื่อผู้รับ</dt>
                        <dd className={styles.metaValue}>{data.recipientName}</dd>
                      </div>
                    ) : null}
                    {data.courseTitle ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaLabel}>หลักสูตร / รายการ</dt>
                        <dd className={styles.metaValue}>{data.courseTitle}</dd>
                      </div>
                    ) : null}
                    {data.issuedAt ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaLabel}>วันที่ออกใบรับรอง</dt>
                        <dd className={styles.metaValue}>{formatIssuedAt(data.issuedAt)}</dd>
                      </div>
                    ) : null}
                    {data.digitalSignatureHash ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaLabel}>ลายเซ็นดิจิทัล (Hash)</dt>
                        <dd className={styles.metaValueHash}>{data.digitalSignatureHash}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              ) : null}
            </div>
          </section>

          <div className={styles.stack}>
            <aside className={styles.panel} aria-labelledby="trust-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="trust-title" className={styles.panelTitle}>ความน่าเชื่อถือและความเป็นส่วนตัว</h2>
                  <p className={styles.panelSub}>ข้อมูลตรวจสอบจากระบบ Sovereign Apex</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <div className={styles.note}>
                  <span className={styles.noteTitle}>หลักฐานการตรวจสอบ</span>
                  ผลการตรวจสอบนี้อ้างอิงข้อมูลจากระบบ Sovereign Apex เท่านั้น
                  โปรดใช้เลขที่ใบรับรองและลายเซ็นดิจิทัลเป็นหลักฐานอ้างอิงหลัก
                </div>
                <div className={`${styles.note} ${styles.noteGold}`} style={{ marginTop: 12 }}>
                  <span className={styles.noteTitle}>PDPA / การเปิดเผยข้อมูล</span>
                  ข้อมูลผู้รับใบรับรองอาจถูกแสดงเท่าที่จำเป็นตามสิทธิ์การเข้าถึงและนโยบายความเป็นส่วนตัว
                  ระบบจะไม่เปิดเผยข้อมูลส่วนบุคคลเกินขอบเขตที่อนุญาต
                </div>
              </div>
            </aside>

            <aside className={styles.panel} aria-labelledby="links-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="links-title" className={styles.panelTitle}>ทางลัด</h2>
                  <p className={styles.panelSub}>ไปยังหน้าที่เกี่ยวข้อง</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <div className={styles.linkList}>
                  <Link className={styles.navLink} href="/library">
                    <span>กลับคลังของฉัน</span>
                    <span className={styles.navLinkArrow} aria-hidden="true">→</span>
                  </Link>
                  <Link className={styles.navLink} href="/support">
                    <span>ติดต่อช่วยเหลือ</span>
                    <span className={styles.navLinkArrow} aria-hidden="true">→</span>
                  </Link>
                  <Link className={styles.navLink} href="/dispute">
                    <span>แจ้งข้อพิพาท / ปัญหาใบรับรอง</span>
                    <span className={styles.navLinkArrow} aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>

        <p className={styles.footerNote}>
          หน้าตรวจสอบนี้แสดงผลตามข้อมูลที่ระบบยืนยันได้ ณ เวลาที่เรียกดู · รหัสอ้างอิง: <span className={styles.mono}>{id}</span>
        </p>
      </div>
    </main>
  );
}
