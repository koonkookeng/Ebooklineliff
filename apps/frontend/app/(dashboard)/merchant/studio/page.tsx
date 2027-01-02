'use client';

// SSOT Phase 073 Task 3/7 — HLS Studio upload (direct-to-R2 + progress)
// Canonical: apps/frontend/app/(dashboard)/merchant/studio/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { merchantApi, putToR2 } from '../../../../lib/dashboard/dashboard-client';
import { UploadQueuePanel } from '../../../../presentation/creator-shell/UploadQueuePanel';
import s from '../../../../components/dashboard/dashboard.module.css';

function StudioInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [pct, setPct] = useState(0);
  const [mbps, setMbps] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    setMsg(null);
    setPct(0);
    try {
      const { uploadUrl, objectKey } = await merchantApi(slug).presignedUpload({
        fileName: file.name, fileSize: file.size, contentType: file.type || 'video/mp4',
      });
      await putToR2(uploadUrl, file, (p, m) => {
        setPct(p);
        setMbps(Math.round(m * 10) / 10);
      });
      setMsg(`อัปโหลดสำเร็จ: ${objectKey} (ส่งต่อ transcode pipeline)`);
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.page}>
      <div className={s.pageHeader}>
        <div className={s.pageHeaderText}>
          <span className={s.kicker}>HLS Studio</span>
          <h1 className={s.title}>สตูดิโอวิดีโอ</h1>
          <p className={s.subtitle}>อัปโหลดไฟล์วิดีโอตรงไปยังพื้นที่จัดเก็บอย่างปลอดภัย พร้อมความคืบหน้าแบบเรียลไทม์ แล้วส่งต่อเข้าระบบ transcode อัตโนมัติ</p>
        </div>
        <span className={`${s.badge} ${s.badgeInfo}`}>Direct-to-R2</span>
      </div>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>Resumable Chunk Upload (Phase 169)</h2>
            <p className={s.panelSub}>แบ่ง chunk, หยุดเมื่อออฟไลน์, Resume จาก IndexedDB แยกตาม Tenant</p>
          </div>
        </div>
        <div className={s.panelBody}>
          <UploadQueuePanel tenant={slug} />
        </div>
      </section>

      <div className={s.split}>
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>อัปโหลดวิดีโอ</h2>
              <p className={s.panelSub}>รองรับ MP4 และไฟล์วิดีโอทั่วไป</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <div className={s.form}>
              <label className={s.field}>
                <span className={s.label}>เลือกไฟล์วิดีโอ</span>
                <input
                  className={s.input}
                  type="file"
                  accept="video/mp4,video/*"
                  disabled={busy}
                  onChange={(e) => void onFile(e.target.files?.[0])}
                />
                <span className={s.hint}>ไฟล์จะถูกอัปโหลดตรงจากเบราว์เซอร์ ไม่ผ่านเซิร์ฟเวอร์แอป</span>
              </label>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#93a7bf', marginBottom: 8 }}>
                  <span>ความคืบหน้า</span>
                  <span style={{ color: '#e8eef7', fontWeight: 700 }}>{pct}% {busy ? `· ${mbps} MB/s` : ''}</span>
                </div>
                <div style={{ height: 12, borderRadius: 999, background: 'rgba(148,163,184,0.12)', overflow: 'hidden', border: '1px solid rgba(148,163,184,0.16)' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #34d399)', transition: 'width 180ms ease' }} />
                </div>
              </div>

              {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>{msg.replace(/^ERROR:\s*/, '')}</div>}
            </div>
          </div>
        </section>

        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>สถานะ pipeline</h2>
              <p className={s.panelSub}>ขั้นตอนหลังอัปโหลด</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <ul className={s.noteList}>
              <li className={s.noteItem}><span className={`${s.noteDot} ${pct > 0 ? s.noteDotGreen : s.noteDotGold}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>1. รับ URL อัปโหลด</strong><div>ระบบออก presigned URL สำหรับ tenant: {slug}</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${pct >= 100 ? s.noteDotGreen : s.noteDotGold}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>2. อัปโหลดไฟล์</strong><div>แสดงเปอร์เซ็นต์และความเร็วเพื่อควบคุมคุณภาพการส่ง</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${msg && !msg.startsWith('ERROR') ? s.noteDotGreen : s.noteDotGold}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>3. ส่งต่อ Transcode</strong><div>เมื่อสำเร็จ ระบบส่ง object key เข้า pipeline HLS อัตโนมัติ</div></div></li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function MerchantStudioPage() {
  return (
    <Suspense fallback={null}>
      <StudioInner />
    </Suspense>
  );
}
