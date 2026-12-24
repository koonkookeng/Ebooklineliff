// SSOT Phase 110 §6 — 360 inspector page shell (5-state machine)
// Canonical: apps/frontend/app/(admin)/users/[id]/inspector/page.tsx
// States: INSPECTOR_INIT (skeleton) → IDLE → LOADING (overlay) →
// SUCCESS (toast) / ERROR (diagnostics + retry). Zero new deps.
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { User360InspectorView } from '@/components/inspector/User360InspectorView';
import { fetchInspectorProfile, fetchAnomaly, type InspectorProfile } from '@/lib/inspector';

type PageState = 'INSPECTOR_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

export default function UserInspectorPage() {
  const params = useParams<{ id: string }>();
  const userId = Array.isArray(params.id) ? params.id[0] : params.id;
  const [state, setState] = useState<PageState>('INSPECTOR_INIT');
  const [profile, setProfile] = useState<InspectorProfile | null>(null);
  const [anomaly, setAnomaly] = useState<{ anomalous: boolean; state: string | null; distinctIps: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const flashTimer = useRef<number | null>(null);
  const alive = useRef(true);

  // Liveness guard + timer cleanup on unmount (no setState after teardown).
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (flashTimer.current !== null) {
        window.clearTimeout(flashTimer.current);
        flashTimer.current = null;
      }
    };
  }, []);

  const load = useCallback(async () => {
    if (!userId) return;
    setState((s) => (s === 'INSPECTOR_INIT' ? s : 'LOADING'));
    try {
      const [p, a] = await Promise.all([fetchInspectorProfile(userId), fetchAnomaly(userId).catch(() => null)]);
      if (!alive.current) return;
      setProfile(p);
      setAnomaly(a);
      setError(null);
      setState('IDLE');
    } catch (e) {
      if (!alive.current) return;
      setError(e instanceof Error ? e.message : 'โหลด 360 profile ไม่สำเร็จ');
      setState('ERROR');
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (msg: string) => {
    setToast(msg);
    setState('SUCCESS');
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => {
      if (!alive.current) return;
      setState('IDLE');
      flashTimer.current = null;
    }, 2200);
  };

  const fail = (msg: string) => {
    setError(msg);
    setState('ERROR');
  };

  return (
    <div className="min-h-screen text-slate-100" style={{ background: 'radial-gradient(1100px 600px at 78% -10%, rgba(16,185,129,0.16), transparent 60%), radial-gradient(900px 500px at 8% 0%, rgba(245,196,81,0.08), transparent 55%), linear-gradient(180deg, #070d1a 0%, #060b16 100%)' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-emerald-400/90 mb-2">Admin · 360° User Inspector</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-white">ตรวจสอบผู้ใช้แบบ 360°</h1>
            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              state === 'ERROR' ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              : state === 'SUCCESS' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : state === 'LOADING' || state === 'INSPECTOR_INIT' ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
              : 'border-slate-600/50 bg-slate-800/50 text-slate-300'
            }`}>
              สถานะ: {{ INSPECTOR_INIT: 'กำลังเริ่มต้น', IDLE: 'พร้อมใช้งาน', LOADING: 'กำลังโหลด', SUCCESS: 'สำเร็จ', ERROR: 'ผิดพลาด' }[state]}
            </span>
          </div>
          <p className="text-slate-400 mt-1">ดูโปรไฟล์ กิจกรรม ความเสี่ยง และดำเนินการดูแลบัญชีจากมุมมองเดียว</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <a href="/admin/users" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">← กลับหน้าผู้ใช้</a>
            <a href="/admin/kyc-queue" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">คิว KYC</a>
            <a href="/moderation" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">Moderation</a>
            <a href="/notifications" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">แจ้งเตือน</a>
            <a href="/dashboard/audit-logs" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">Audit Logs</a>
          </div>
        </div>

        {state === 'INSPECTOR_INIT' && (
          <div className="space-y-4 animate-pulse" aria-busy="true">
            <div className="h-28 rounded-xl bg-[#111e30]/80 border border-slate-700/40" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => <div key={i} className="h-32 rounded-xl bg-[#111e30]/80 border border-slate-700/40" />)}
            </div>
          </div>
        )}

        {state === 'ERROR' && !profile && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/40 p-6 text-sm text-rose-200" role="alert">
            <p className="font-bold">โหลดข้อมูลไม่สำเร็จ{error ? `: ${error}` : ''}</p>
            <p className="text-xs mt-1 text-rose-200/80">Error code: INSPECTOR_FETCH_FAILED · ตรวจสอบสิทธิ์/เครือข่ายแล้วลองใหม่</p>
            <button onClick={load} className="mt-3 px-4 py-2 rounded-lg bg-rose-600 text-white text-sm hover:bg-rose-500">ลองใหม่</button>
          </div>
        )}

        {profile && state !== 'INSPECTOR_INIT' && (
          <>
            {anomaly?.anomalous && (
              <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-950/40 p-4 text-sm text-amber-100" role="alert">
                ตรวจพบความเคลื่อนไหวผิดปกติ (SUSPICIOUS_CONCURRENCY) — {anomaly.distinctIps.length} IPs ใน 60 วินาที · แนะนำ Revoke Sessions ทันที
              </div>
            )}
            {toast && state === 'SUCCESS' && (
              <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-950/40 p-3 text-sm text-emerald-200" role="status">{toast}</div>
            )}
            {error && state === 'ERROR' && (
              <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-sm text-rose-200" role="alert">
                {error} <button onClick={load} className="ml-2 underline">ลองใหม่</button>
              </div>
            )}
            <div className="relative">
              {state === 'LOADING' && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#060b16]/50 rounded-xl">
                  <span className="h-8 w-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" aria-label="กำลังโหลด" />
                </div>
              )}
              <User360InspectorView profile={profile} onChanged={setProfile} onToast={flash} onError={fail} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
