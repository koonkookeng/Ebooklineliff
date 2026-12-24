// SSOT Phase 048 §6.1 — LIFF public certificate verification route
// Canonical: apps/frontend/app/(liff)/verify/cert/[id]/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import styles from '../../../../../components/learning/learning.module.css';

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

function CertificateVerifyPage({ id }: { id: string }) {
  const [state, setState] = useState<CertState>('LIFF_INIT');
  const [data, setData] = useState<CertData | null>(null);

  const load = useCallback(async () => {
    setState('LOADING');
    const result = await fetchCertData(id);
    setData(result);
    setState(result ? 'SUCCESS' : 'ERROR');
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const loading = state === 'LIFF_INIT' || state === 'LOADING';

  return (
    <main className={styles.page} data-ui-state={state}>
      <div className={styles.shellNarrow}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>ตรวจสอบใบรับรอง</span>
            </div>
            <div className={styles.titleRow}>
              <div className={`${styles.crest} ${styles.crestGold}`} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="5"/><path d="M8.21 13.89 7 23l5-3 5 3-1.21-9.12"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>ตรวจสอบใบรับรองดิจิทัล</h1>
                <p className={styles.subtitle}>ตรวจสอบความถูกต้องของใบรับรองจากรหัสอ้างอิงและลายเซ็นดิจิทัล</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeGold}`}>VERIFICATION</span>
          </div>
        </div>

        <div className={styles.grid2}>
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>ผลการตรวจสอบ</h2>
                <p className={styles.panelSub}>Certificate No: <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#e8eef7' }}>{data?.certificateNo ?? id}</span></p>
              </div>
              {!loading && data && (
                <span className={`${styles.badge} ${data.isValid ? styles.badgeEmerald : styles.badgeDanger}`}>
                  {data.isValid ? 'VERIFIED' : 'INVALID'}
                </span>
              )}
            </div>
            <div className={styles.panelPad}>
              {loading && (
                <div aria-busy="true">
                  <div className={styles.skeleton} style={{ height: 16, width: '50%', marginBottom: 12 }} />
                  <div className={styles.skeleton} style={{ height: 12, width: '80%', marginBottom: 8 }} />
                  <div className={styles.skeleton} style={{ height: 12, width: '70%', marginBottom: 8 }} />
                  <div className={styles.skeleton} style={{ height: 12, width: '90%' }} />
                  <p className={styles.muted} style={{ marginTop: 14, fontSize: 13 }}>กำลังตรวจสอบใบรับรอง...</p>
                </div>
              )}

              {state === 'ERROR' || (!loading && !data) ? (
                <div className={styles.stateBox} role="alert" style={{ padding: '20px 0' }}>
                  <div className={styles.stateIcon} style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)' }}>!</div>
                  <h3 className={styles.stateTitle}>ตรวจสอบใบรับรองไม่สำเร็จ</h3>
                  <p className={styles.stateText}>ไม่สามารถยืนยันข้อมูลได้ในขณะนี้ หรือไม่พบใบรับรอง</p>
                  <button type="button" onClick={() => void load()} className={`${styles.btn} ${styles.btnPrimary}`} style={{ marginTop: 16 }}>ลองใหม่</button>
                </div>
              ) : null}

              {state === 'SUCCESS' && data && (
                <div>
                  <div className={`${styles.note} ${data.isValid ? '' : ''}`} style={data.isValid ? { marginBottom: 16 } : { marginBottom: 16, borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)', color: '#fecaca' }} aria-live="polite">
                    {data.isValid ? '✅ ใบรับรองนี้ถูกต้องและตรวจสอบได้จากระบบ' : '❌ ไม่พบใบรับรองนี้ หรือใบรับรองไม่ถูกต้อง'}
                    {data.message ? ` — ${data.message}` : ''}
                  </div>
                  <div className={styles.list}>
                    {data.recipientName && <div className={styles.listRow} style={{ paddingLeft: 0, paddingRight: 0 }}><span className={styles.muted}>ชื่อผู้รับ</span><span style={{ fontSize: 13, fontWeight: 600 }}>{data.recipientName}</span></div>}
                    {data.courseTitle && <div className={styles.listRow} style={{ paddingLeft: 0, paddingRight: 0 }}><span className={styles.muted}>หลักสูตร</span><span style={{ fontSize: 13, fontWeight: 600 }}>{data.courseTitle}</span></div>}
                    {data.issuedAt && <div className={styles.listRow} style={{ paddingLeft: 0, paddingRight: 0 }}><span className={styles.muted}>ออกเมื่อ</span><span style={{ fontSize: 13 }}>{data.issuedAt}</span></div>}
                    {data.digitalSignatureHash && (
                      <div className={styles.listRow} style={{ paddingLeft: 0, paddingRight: 0, alignItems: 'flex-start' }}>
                        <span className={styles.muted}>ลายเซ็นดิจิทัล</span>
                        <span style={{ fontSize: 11, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#93a7bf', wordBreak: 'break-all', textAlign: 'right', maxWidth: '62%' }}>{data.digitalSignatureHash}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={styles.stack}>
            <div className={styles.panel}>
              <div className={styles.panelHeader}><h2 className={styles.panelTitle}>ความน่าเชื่อถือ</h2></div>
              <div className={styles.panelPad}>
                <div className={styles.note} style={{ marginBottom: 10 }}>
                  ผลการตรวจสอบอ้างอิงข้อมูลจากระบบ Sovereign Apex เท่านั้น ห้ามใช้สถานะที่แสดงบนหน้าจอเป็นหลักฐานโดยไม่ตรวจสอบรหัสใบรับรอง
                </div>
                <p className={styles.muted} style={{ fontSize: 12, margin: 0, lineHeight: 1.7 }}>
                  ข้อมูลผู้รับใบรับรองอาจถูกปกปิดบางส่วนตามสิทธิ์การเข้าถึงและนโยบาย PDPA
                </p>
              </div>
            </div>
            <div className={styles.panel}>
              <div className={styles.panelPad}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>ทางลัด</div>
                <div className={styles.linkRow} style={{ marginTop: 0 }}>
                  <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
                  <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
                  <Link className={styles.navLink} href="/dispute">ข้อพิพาท</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffVerifyCertPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  if (!id) {
    return (
      <main className={styles.page}>
        <div className={styles.shellNarrow}>
          <div className={styles.panel}><div className={styles.stateBox}><h1 className={styles.stateTitle}>ไม่พบรหัสใบรับรอง</h1><Link className={`${styles.btn} ${styles.btnPrimary}`} href="/library" style={{ marginTop: 16 }}>กลับคลังของฉัน</Link></div></div>
        </div>
      </main>
    );
  }
  return <CertificateVerifyPage id={id} />;
}
