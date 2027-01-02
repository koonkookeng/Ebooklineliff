// SSOT Phase 113 §2/§6 — LIFF dispute center (form + escrow + timeline)
// Canonical: apps/frontend/app/(liff)/dispute/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { DisputeFilingForm } from '@/components/dispute/DisputeFilingForm';
import { EscrowStatusCard } from '@/components/dispute/EscrowStatusCard';
import { disputeApi, type DisputeDetailView, type DisputeUiState, type EscrowStatusView } from '@/lib/dispute/dispute-client';
import { StepUpAuthSheet } from '../../../presentation/client-pwa/StepUpAuthSheet';
import { useStepUpAuth } from '../../../application/client-pwa/use-step-up-auth';
import { buildContextHeaders, newIdempotencyKey } from '../../../lib/context-headers';
import styles from '../group5.module.css';

function DisputeCenterInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(tenant)}`;
  const orderId = params.get('orderId') ?? '';
  const netAmount = Number(params.get('netAmount') ?? 0);
  const [state, setState] = useState<DisputeUiState>('LIFF_INIT');
  const [escrow, setEscrow] = useState<EscrowStatusView | null>(null);
  const [dispute, setDispute] = useState<DisputeDetailView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stepUp = useStepUpAuth();
  const [stepUpOpen, setStepUpOpen] = useState(false);
  type ClaimBody = { orderId: string; reason: string; description: string; evidenceImageUrls: string[]; requestedRefundAmount: number };
  const pendingClaimRef = useRef<{ body: ClaimBody; idempotencyKey: string } | null>(null);
  const aliveRef = useRef(true);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const fresh = () => aliveRef.current && seq === loadSeq.current;
    if (!orderId) {
      if (!fresh()) return;
      setError('ไม่พบรหัสคำสั่งซื้อ (orderId) สำหรับเปิดเคส');
      setErrorCode('DISPUTE_NO_ORDER');
      setState('ERROR');
      return;
    }
    try {
      const [e, d] = await Promise.all([
        disputeApi(tenant).escrowStatus(orderId).catch(() => null),
        disputeApi(tenant).disputeByOrder(orderId).catch(() => null),
      ]);
      if (!fresh()) return;
      setEscrow(e);
      setDispute(d);
      setState('IDLE');
    } catch (err) {
      if (!fresh()) return;
      setError(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
      setErrorCode('DISPUTE_LOAD_FAILED');
      setState('ERROR');
    }
  }, [tenant, orderId]);

  useEffect(() => {
    aliveRef.current = true;
    void load();
    return () => {
      aliveRef.current = false;
      loadSeq.current++;
    };
  }, [load]);

  useEffect(() => {
    if (stepUp.needsStepUp) setStepUpOpen(true);
  }, [stepUp.needsStepUp]);

  async function runSubmit(body: ClaimBody, idempotencyKey: string): Promise<void> {
    const seq = loadSeq.current;
    setBusy(true);
    setState('LOADING');
    setError(null);
    setErrorCode(null);
    try {
      await disputeApi(tenant).fileClaim(body, { idempotencyKey, twoFactorVerified: true });
      if (!aliveRef.current || seq !== loadSeq.current) return;
      setState('SUCCESS');
      await load();
      if (!aliveRef.current) return;
      setState('IDLE');
    } catch (err) {
      if (!aliveRef.current || seq !== loadSeq.current) return;
      const message = err instanceof Error ? err.message : 'ส่งข้อพิพาทไม่สำเร็จ';
      setError(message);
      setErrorCode(message.includes('7 วัน') ? 'DISPUTE_WINDOW_EXPIRED' : 'DISPUTE_SUBMIT_FAILED');
      setState('ERROR');
    } finally {
      if (aliveRef.current && seq === loadSeq.current) setBusy(false);
    }
  }

  async function submit(body: ClaimBody): Promise<void> {
    const idempotencyKey = newIdempotencyKey();
    if (stepUp.needsStepUp) {
      pendingClaimRef.current = { body, idempotencyKey };
      setStepUpOpen(true);
      return;
    }
    await runSubmit(body, idempotencyKey);
  }

  async function stageEvidence(blob: Blob): Promise<string> {
    const fileName = `dispute-${orderId}-${Date.now().toString(36)}.jpg`;
    const presignRes = await fetch(`/api/builder/presign-upload?tenant=${encodeURIComponent(tenant)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildContextHeaders({ idempotencyKey: newIdempotencyKey(), twoFactorVerified: stepUp.isVerified }),
      },
      body: JSON.stringify({ fileName, fileSize: blob.size, contentType: 'image/jpeg', kind: 'dispute-evidence' }),
    });
    if (!presignRes.ok) throw new Error(`presign ${presignRes.status}`);
    const { uploadUrl } = (await presignRes.json()) as { uploadUrl: string; objectKey: string };
    if (!uploadUrl) throw new Error('presign missing uploadUrl');
    const put = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'image/jpeg',
        ...buildContextHeaders({ idempotencyKey: newIdempotencyKey(), twoFactorVerified: stepUp.isVerified }),
      },
      body: blob,
    });
    if (!put.ok) throw new Error(`vault upload ${put.status}`);
    return uploadUrl.split('?')[0]!;
  }

  async function cancelClaim(): Promise<void> {
    if (!dispute) return;
    setBusy(true);
    const seq = loadSeq.current;
    try {
      await disputeApi(tenant).cancelClaim(dispute.id, {
        idempotencyKey: newIdempotencyKey(),
        twoFactorVerified: stepUp.isVerified,
      });
      if (!aliveRef.current || seq !== loadSeq.current) return;
      await load();
    } catch (err) {
      if (!aliveRef.current || seq !== loadSeq.current) return;
      setError(err instanceof Error ? err.message : 'ยกเลิกข้อพิพาทไม่สำเร็จ');
      setErrorCode('DISPUTE_CANCEL_FAILED');
    } finally {
      if (aliveRef.current && seq === loadSeq.current) setBusy(false);
    }
  }

  if (state === 'LIFF_INIT') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดศูนย์ข้อพิพาท</p>
            <p className={styles.stateDesc}>กำลังตรวจสอบสถานะคำสั่งซื้อและเคสที่เกี่ยวข้อง</p>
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
            <div className={styles.breadcrumb}>
              <Link href={`/orders${tenantQ}`}>คำสั่งซื้อ</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>ข้อพิพาท</span>
            </div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Dispute & Escrow</p>
            <h1 className={styles.title}>ศูนย์โต้แย้งคำสั่งซื้อ</h1>
            <p className={styles.subtitle}>
              เปิดเคส ตรวจสอบสถานะพักเงิน (Escrow) และติดตามการพิจารณา — ระบบจะไม่ปลดล็อกสิทธิ์ดิจิทัลก่อนผ่านเงื่อนไขเคลียร์ที่กำหนด
            </p>
          </div>
          <div className={styles.badgeRow}>
            {orderId ? <span className={styles.badge}>Order: <span className={styles.mono}>{orderId.slice(0, 12)}{orderId.length > 12 ? '…' : ''}</span></span> : <span className={`${styles.badge} ${styles.badgeWarn}`}>ไม่มี Order ID</span>}
            {dispute ? <span className={`${styles.badge} ${styles.badgeWarn}`}>มีเคสที่เปิดอยู่</span> : <span className={`${styles.badge} ${styles.badgeEmerald}`}>พร้อมตรวจสอบ</span>}
          </div>
        </header>

        {state === 'ERROR' && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
            <strong>เกิดข้อผิดพลาด</strong> {error ?? 'ไม่สามารถดำเนินการได้'}
            {errorCode ? <span className={styles.mono}> [{errorCode}]</span> : null}
            <div className={styles.actionRow}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void load()}>ลองใหม่</button>
              <Link href={`/support${tenantQ}${orderId ? `&orderId=${encodeURIComponent(orderId)}` : ''}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อซัพพอร์ต</Link>
            </div>
          </div>
        )}
        {state === 'LOADING' && (
          <div className={styles.note}>
            <span className={styles.spinner} aria-hidden="true" style={{ width: 16, height: 16, display: 'inline-block', verticalAlign: 'middle', marginRight: 8, marginBottom: 0 }} />
            กำลังบีบอัดและส่งข้อมูลหลักฐาน…
          </div>
        )}

        <div className={styles.grid2}>
          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>สถานะ Escrow / เคส</h2>
                  <p className={styles.cardDesc}>สรุปสถานะการพักเงินและข้อพิพาทของคำสั่งซื้อนี้</p>
                </div>
              </div>
              <EscrowStatusCard escrow={escrow} dispute={dispute} />
              {dispute && (
                <form
                  className={styles.actionRow}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void cancelClaim();
                  }}
                >
                  <button type="submit" className={`${styles.btn} ${styles.btnDanger}`} disabled={busy || dispute.status === 'CANCELLED_BY_BUYER'}>
                    ยกเลิกข้อพิพาท (คืนสถานะพักเงิน)
                  </button>
                </form>
              )}
            </section>

            {!dispute && (state === 'IDLE' || state === 'ERROR') && (
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <div>
                    <h2 className={styles.cardTitle}>เปิดเคสโต้แย้ง</h2>
                    <p className={styles.cardDesc}>กรอกรายละเอียดและแนบหลักฐาน ระบบจะบีบอัดภาพก่อนส่งเพื่อประหยัดพื้นที่</p>
                  </div>
                </div>
                <DisputeFilingForm
                  orderId={orderId}
                  netAmount={netAmount}
                  busy={busy}
                  error={state === 'ERROR' ? error : null}
                  onSubmit={submit}
                  onCompressed={stageEvidence}
                />
              </section>
            )}
          </div>

          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>ภาพรวมคำสั่งซื้อ</h2>
                  <p className={styles.cardDesc}>ข้อมูลอ้างอิงสำหรับการพิจารณาเคส</p>
                </div>
              </div>
              <div className={styles.stack}>
                <div className={styles.listRow}>
                  <span className={styles.listRowMain}><span className={styles.listRowTitle}>รหัสคำสั่งซื้อ</span><span className={styles.listRowMeta}>ใช้สำหรับติดตามและอ้างอิงกับทีมงาน</span></span>
                  <span className={`${styles.badge} ${styles.mono}`}>{orderId || '—'}</span>
                </div>
                <div className={styles.listRow}>
                  <span className={styles.listRowMain}><span className={styles.listRowTitle}>ยอดสุทธิที่อ้างอิง</span><span className={styles.listRowMeta}>ยอดตามคำขอคืน/โต้แย้ง (บาท)</span></span>
                  <span className={styles.badge}>{netAmount > 0 ? netAmount.toLocaleString('th-TH') : '—'}</span>
                </div>
                <div className={styles.listRow}>
                  <span className={styles.listRowMain}><span className={styles.listRowTitle}>สถานะเคส</span><span className={styles.listRowMeta}>อัปเดตตามผลการตรวจสอบ</span></span>
                  <span className={`${styles.badge} ${dispute ? styles.badgeWarn : styles.badgeEmerald}`}>{dispute ? dispute.status : 'ยังไม่มีเคส'}</span>
                </div>
              </div>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ขั้นตอนถัดไป</h2>
              <ul className={styles.list} style={{ marginTop: 12 }}>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>ตรวจสถานะคำสั่งซื้อ</span><span className={styles.listRowMeta}>ดู timeline การชำระเงินและตรวจสลิป</span></span><Link href={`/checkout/status${tenantQ}${orderId ? `&orderId=${encodeURIComponent(orderId)}` : ''}`} className={`${styles.btn} ${styles.btnGhost}`}>ดูสถานะ</Link></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>อัปโหลดสลิปเพิ่มเติม</span><span className={styles.listRowMeta}>กรณียอดขาด/เกินหรือหลักฐานไม่ชัด</span></span><Link href={`/checkout/slip-upload${tenantQ}${orderId ? `&orderId=${encodeURIComponent(orderId)}` : ''}`} className={`${styles.btn} ${styles.btnGhost}`}>อัปโหลดสลิป</Link></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>ขอความช่วยเหลือ</span><span className={styles.listRowMeta}>คุยกับทีมงานพร้อมแนบ trace/context</span></span><Link href={`/support${tenantQ}${orderId ? `&orderId=${encodeURIComponent(orderId)}` : ''}`} className={`${styles.btn} ${styles.btnGhost}`}>Support</Link></li>
              </ul>
            </section>

            <div className={styles.note}>
              ระบบคุ้มครอง Escrow: เงินจะถูกพักจนกว่าคำสั่งซื้อจะผ่านเงื่อนไขเคลียร์ที่กำหนด หรือเคสถูกปิดอย่างเป็นทางการ
            </div>
          </div>
        </div>
      </div>
      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={false}
        title="ยืนยันตัวตนก่อนยื่นข้อพิพาท (Step-Up Auth)"
        onVerified={() => {
          setStepUpOpen(false);
          const pending = pendingClaimRef.current;
          pendingClaimRef.current = null;
          if (pending) void runSubmit(pending.body, pending.idempotencyKey);
        }}
        onCancel={() => {
          pendingClaimRef.current = null;
          setStepUpOpen(false);
        }}
      />
    </main>
  );
}

export default function LiffDisputeCenterPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.shell}>
            <div className={styles.stateCard}>
              <div className={styles.spinner} aria-hidden="true" />
              <p className={styles.stateTitle}>กำลังโหลดศูนย์ข้อพิพาท…</p>
            </div>
          </div>
        </main>
      }
    >
      <DisputeCenterInner />
    </Suspense>
  );
}
