// SSOT Phase 108 §6.1 — Super Admin Tenants Console Page
// Canonical: apps/frontend/app/(admin)/super-admin/tenants/page.tsx
// - 5-state UI: TENANT_INIT, IDLE, LOADING, SUCCESS, ERROR
// - Virtualized table, metrics widget, provisioning drawer, lifecycle switcher
// - Zero new deps (uses existing UI components)
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { TenantListTable } from '@/components/super-admin/tenants/TenantListTable';
import { TenantMetricsWidget } from '@/components/super-admin/tenants/TenantMetricsWidget';
import { TenantProvisioningDrawer } from '@/components/super-admin/tenants/TenantProvisioningDrawer';

type TenantUiState = 'TENANT_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface TenantCompany {
  id: string;
  name: string;
  slug: string;
  status: string;
  packageTier: string;
  contactEmail: string;
  primaryColor: string;
  maxUsers: number;
  maxStorageBytes: string;
  maxMonthlyLiffMAU: number;
  domains: Array<{ domain: string; status: string; isPrimary: boolean }>;
  activeSubscription?: { packageTier: string; monthlyFee: number; expiresAt: string } | null;
  domainCount: number;
  createdAt: string;
}

interface TenantsResponse {
  items: TenantCompany[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

interface MetricsResponse {
  totalTenants: number;
  activeTenants: number;
  trialTenants: number;
  suspendedTenants: number;
  totalStorageGB: number;
  totalUsers: number;
  totalMAU: number;
  platformGMV: number;
}

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

export default function SuperAdminTenantsPage() {
  const [uiState, setUiState] = useState<TenantUiState>('TENANT_INIT');
  const [tenants, setTenants] = useState<TenantCompany[]>([]);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [filters] = useState({ status: '', packageTier: '', search: '' });
  const [isProvisioningDrawerOpen, setIsProvisioningDrawerOpen] = useState(false);
  const [provisioningLoading, setProvisioningLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [detailTenantId, setDetailTenantId] = useState<string | null>(null);
  const [detailTenant, setDetailTenant] = useState<TenantCompany | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // All deferred UI work is registered so unmount clears it; async work
  // checks the mounted flag before any setState.
  const isMountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const fetchTenants = useCallback(async () => {
    setUiState('LOADING');
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(filters.status && { status: filters.status }),
        ...(filters.packageTier && { packageTier: filters.packageTier }),
        ...(filters.search && { search: filters.search }),
      });

      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants?${params}`, {
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });

      if (!res.ok) throw new Error(`Failed to fetch tenants: ${res.status}`);

      const data: TenantsResponse = await res.json();
      if (!isMountedRef.current) return;
      setTenants(data.items);
      setTotal(data.meta.total);
      setUiState('IDLE');
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load tenants');
      setUiState('ERROR');
    }
  }, [page, limit, filters]);

  const fetchMetrics = useCallback(async () => {
    try {
      // This would be a separate metrics endpoint in a real implementation
      // For now, compute from tenants data
      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants?limit=1000`, {
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });
      if (res.ok) {
        const data: TenantsResponse = await res.json();
        if (!isMountedRef.current) return;
        const items = data.items;
        setMetrics({
          // Server total counts every tenant, not just this page of 1000.
          totalTenants: data.meta.total,
          activeTenants: items.filter((t) => t.status === 'ACTIVE').length,
          trialTenants: items.filter((t) => t.status === 'TRIAL_ACTIVE').length,
          suspendedTenants: items.filter((t) =>
            t.status.startsWith('SUSPENDED')
          ).length,
          totalStorageGB: items.reduce((sum, t) => sum + Number(t.maxStorageBytes) / 1e9, 0),
          totalUsers: items.reduce((sum, t) => sum + t.maxUsers, 0),
          totalMAU: items.reduce((sum, t) => sum + t.maxMonthlyLiffMAU, 0),
          platformGMV: 0, // Would come from finance module
        });
      }
    } catch {
      // Metrics are optional
    }
  }, []);

  useEffect(() => {
    fetchTenants();
    fetchMetrics();
  }, [fetchTenants, fetchMetrics]);

  // Detail is shown in a modal: no broken /super-admin/tenants/:id route.
  useEffect(() => {
    if (!detailTenantId) {
      setDetailTenant(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    fetch(`${BACKEND_URL}/api/v1/super-admin/tenants/${encodeURIComponent(detailTenantId)}`, {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load tenant detail: ${res.status}`);
        return (await res.json()) as TenantCompany;
      })
      .then((data) => {
        if (active && isMountedRef.current) setDetailTenant(data);
      })
      .catch((err: unknown) => {
        if (active && isMountedRef.current) {
          setError(err instanceof Error ? err.message : 'Failed to load tenant detail');
        }
      })
      .finally(() => {
        if (active && isMountedRef.current) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [detailTenantId]);

  const handleStatusChange = async (tenantId: string, status: string, reason?: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants/${tenantId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status, reason: reason ?? 'Status updated via console' }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      if (!isMountedRef.current) return;
      setSuccessMessage(`Status updated to ${status}`);
      fetchTenants();
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handlePackageChange = async (tenantId: string, packageTier: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants/${tenantId}/package`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ packageTier }),
      });
      if (!res.ok) throw new Error('Failed to update package');
      if (!isMountedRef.current) return;
      setSuccessMessage(`Package updated to ${packageTier}`);
      fetchTenants();
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to update package');
    }
  };

  const handleDomainVerify = async (tenantId: string, domain: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants/${tenantId}/domains/${domain}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to verify domain');
      if (!isMountedRef.current) return;
      setSuccessMessage(`Domain verification initiated for ${domain}`);
      fetchTenants();
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to verify domain');
    }
  };

  const handleCachePurge = async (tenantId: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants/${tenantId}/cache/purge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ tenantId }),
      });
      if (!res.ok) throw new Error('Failed to purge cache');
      if (!isMountedRef.current) return;
      setSuccessMessage('Cache purged successfully');
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to purge cache');
    }
  };

  const handleProvisionTenant = async (data: any) => {
    setProvisioningLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/super-admin/tenants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to provision tenant');
      }
      if (!isMountedRef.current) return;
      setSuccessMessage(`Tenant "${data.companyName}" provisioned successfully!`);
      setIsProvisioningDrawerOpen(false);
      setUiState('SUCCESS');
      fetchTenants();
      scheduleTimer(() => {
        if (isMountedRef.current) setUiState('IDLE');
      }, 2500);
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to provision tenant');
    } finally {
      if (isMountedRef.current) setProvisioningLoading(false);
    }
  };

  const handleViewDetail = (tenantId: string) => {
    // Open a modal — no /super-admin/tenants/:id page exists.
    setDetailTenantId(tenantId);
  };

  const clearMessages = () => {
    setError(null);
    setSuccessMessage(null);
  };

  const stateLabel: Record<TenantUiState, string> = {
    TENANT_INIT: 'กำลังเริ่มต้น',
    IDLE: 'พร้อมใช้งาน',
    LOADING: 'กำลังโหลด',
    SUCCESS: 'สำเร็จ',
    ERROR: 'ผิดพลาด',
  };

  return (
    <div className="min-h-screen text-slate-100" style={{ background: 'radial-gradient(1100px 600px at 78% -10%, rgba(16,185,129,0.16), transparent 60%), radial-gradient(900px 500px at 8% 0%, rgba(245,196,81,0.08), transparent 55%), linear-gradient(180deg, #070d1a 0%, #060b16 100%)' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-emerald-400/90 mb-2">Super Admin</p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-white">
                Tenant Orchestration Console
              </h1>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                uiState === 'ERROR' ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                : uiState === 'SUCCESS' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : uiState === 'LOADING' || uiState === 'TENANT_INIT' ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                : 'border-slate-600/50 bg-slate-800/50 text-slate-300'
              }`}>
                สถานะ: {stateLabel[uiState]}
              </span>
            </div>
            <p className="mt-1 text-slate-400">
              จัดการบริษัท แพ็กเกจ โดเมน และโควตาทั้งแพลตฟอร์มแบบรวมศูนย์
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <a href="/super-admin/tenants" className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-200">Tenants</a>
              <a href="/admin/users" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">ผู้ใช้</a>
              <a href="/finance/receiving-banks" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">บัญชีรับเงิน</a>
              <a href="/finance/slip-review" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">ตรวจสลิป</a>
              <a href="/notifications" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">แจ้งเตือน</a>
              <a href="/moderation" className="rounded-full border border-slate-700/60 bg-slate-900/40 px-3 py-1.5 text-slate-300 hover:text-white">Moderation</a>
            </div>
          </div>
          <button
            onClick={() => setIsProvisioningDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors self-start"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            สร้าง Tenant ใหม่
          </button>
        </div>

        {/* Messages */}
        {(error || successMessage) && (
          <div className={`mb-6 flex items-center gap-3 p-4 rounded-xl border ${error ? 'border-rose-500/30 bg-rose-950/35 text-rose-100' : 'border-emerald-500/30 bg-emerald-950/35 text-emerald-100'}`} role={error ? 'alert' : 'status'}>
            {error && (
              <>
                <svg className="w-5 h-5 text-rose-400 flex-none" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span className="flex-1 text-sm">{error}</span>
                <button onClick={clearMessages} className="text-slate-400 hover:text-white" aria-label="ปิดข้อความ">×</button>
              </>
            )}
            {successMessage && !error && (
              <>
                <svg className="w-5 h-5 text-emerald-400 flex-none" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="flex-1 text-sm">{successMessage}</span>
                <button onClick={clearMessages} className="text-slate-400 hover:text-white" aria-label="ปิดข้อความ">×</button>
              </>
            )}
          </div>
        )}

        {/* Metrics Widget */}
        {metrics && <TenantMetricsWidget {...metrics} />}

        {/* Skeleton during first load (TENANT_INIT) / refetch (LOADING) */}
        {(uiState === 'TENANT_INIT' || (uiState === 'LOADING' && tenants.length === 0)) && (
          <div className="bg-[#111e30]/80 backdrop-blur rounded-xl border border-slate-700/40 p-8 animate-pulse" aria-busy="true">
            <div className="h-6 w-1/3 bg-slate-700/70 rounded mb-4" />
            <div className="space-y-3">
              <div className="h-10 bg-slate-800/70 rounded" />
              <div className="h-10 bg-slate-800/70 rounded" />
              <div className="h-10 bg-slate-800/70 rounded" />
            </div>
          </div>
        )}

        {/* Tenant List Table */}
        <TenantListTable
          tenants={tenants}
          page={page}
          limit={limit}
          total={total}
          onPageChange={setPage}
          onStatusChange={handleStatusChange}
          onPackageChange={handlePackageChange}
          onDomainVerify={handleDomainVerify}
          onCachePurge={handleCachePurge}
          onViewDetail={handleViewDetail}
        />

        {/* Provisioning Drawer */}
        <TenantProvisioningDrawer
          isOpen={isProvisioningDrawerOpen}
          onClose={() => setIsProvisioningDrawerOpen(false)}
          onSubmit={handleProvisionTenant}
          loading={provisioningLoading}
        />

        {/* Tenant detail modal (replaces the broken detail-page navigation) */}
        {detailTenantId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-label="Tenant detail">
            <div className="absolute inset-0 bg-black/50" onClick={() => setDetailTenantId(null)} />
            <div className="relative w-full max-w-lg bg-[#111e30]/80 backdrop-blur rounded-2xl border border-slate-700/40 p-6 shadow-xl">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-xl font-bold text-slate-100">
                  {detailTenant?.name ?? 'Tenant detail'}
                </h2>
                <button
                  onClick={() => setDetailTenantId(null)}
                  aria-label="Close tenant detail"
                  className="text-slate-500 hover:text-slate-200 text-2xl leading-none"
                >
                  ×
                </button>
              </div>
              {detailLoading && <p className="mt-4 text-sm text-slate-400">กำลังโหลดรายละเอียด tenant…</p>}
              {detailTenant && (
                <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-200">
                  <div><dt className="text-xs text-slate-500">Slug</dt><dd className="font-mono">{detailTenant.slug}</dd></div>
                  <div><dt className="text-xs text-slate-500">สถานะ</dt><dd>{detailTenant.status}</dd></div>
                  <div><dt className="text-xs text-slate-500">แพ็กเกจ</dt><dd>{detailTenant.packageTier}</dd></div>
                  <div><dt className="text-xs text-slate-500">ผู้ติดต่อ</dt><dd className="break-all">{detailTenant.contactEmail}</dd></div>
                  <div><dt className="text-xs text-slate-500">ผู้ใช้ / MAU</dt><dd>{detailTenant.maxUsers.toLocaleString('th-TH')} / {detailTenant.maxMonthlyLiffMAU.toLocaleString('th-TH')}</dd></div>
                  <div><dt className="text-xs text-slate-500">โดเมน</dt><dd>{detailTenant.domains.length}</dd></div>
                  <div className="col-span-1 sm:col-span-2">
                    <dt className="text-xs text-slate-500">การสมัครใช้งาน</dt>
                    <dd>{detailTenant.activeSubscription
                      ? `${detailTenant.activeSubscription.packageTier} · ฿${detailTenant.activeSubscription.monthlyFee}`
                      : 'ไม่มี subscription ที่ใช้งานอยู่'}</dd>
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <dt className="text-xs text-slate-500">สร้างเมื่อ</dt><dd>{formatDetailDate(detailTenant.createdAt)}</dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatDetailDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}