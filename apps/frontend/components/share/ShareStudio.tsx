'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { persistAffiliateAttribution } from '@/lib/resolver';
import { affiliateApi, cacheAffiliateCode, type AffiliateDashboard } from '@/lib/affiliate/affiliate-client';
import { useLineFlexShare } from '@/hooks/useLineFlexShare';
import { cartStore } from '@/stores/useCartStore';
import styles from './share.module.css';

export type ShareStudioUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

type ShareTarget = 'product' | 'campaign' | 'flash-sale' | 'group-buy' | 'storefront';

interface LinkResult {
  signedUrl: string;
  qrCodeUrl: string;
  affiliateCode: string;
}

function Icon({ name }: { name: string }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  switch (name) {
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
    case 'cart':
      return <svg {...common}><path d="M6 7V5a2 2 0 1 1 4 0v2" /><path d="M3 7h14l-1 13H4L3 7Z" /><path d="M14 7V5a2 2 0 1 0-4 0" /></svg>;
    case 'share':
      return <svg {...common}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 11 7.6-4.9M8.2 13l7.6 4.9" /></svg>;
    case 'spark':
      return <svg {...common}><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" /></svg>;
    case 'shield':
      return <svg {...common}><path d="M12 3 20 6v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V6l8-3Z" /><path d="m9 12 2 2 4-5" /></svg>;
    case 'arrow':
      return <svg {...common}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
    case 'copy':
      return <svg {...common}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>;
    case 'qr':
      return <svg {...common}><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" /></svg>;
    case 'home':
      return <svg {...common}><path d="m3 10.5 9-7 9 7" /><path d="M5 9.5V21h14V9.5" /></svg>;
    case 'error':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'ready':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /><path d="M12 8v8" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

const TARGETS: Array<{ key: ShareTarget; label: string; route: string }> = [
  { key: 'product', label: 'สินค้า /pdp', route: '/pdp/[slug]' },
  { key: 'campaign', label: 'แคมเปญ /campaigns', route: '/campaigns' },
  { key: 'flash-sale', label: 'Flash Sale', route: '/flash-sale' },
  { key: 'group-buy', label: 'ห้องรวมกลุ่ม', route: '/group-buy' },
  { key: 'storefront', label: 'หน้าหลัก /storefront', route: '/storefront' },
];

function ShareStudioInner({ tenantId: tenantProp }: { tenantId?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const tenant = tenantProp ?? params.get('tenant') ?? 'default';
  const initialProductId = params.get('productId') ?? '';
  const refToken = params.get('refToken');
  const ref = params.get('ref');
  const isEntry = !!refToken;

  const [uiState, setUiState] = useState<ShareStudioUiState>('LIFF_INIT');
  const [entryState, setEntryState] = useState<'LIFF_INIT' | 'LOADING' | 'SUCCESS' | 'ERROR'>('LIFF_INIT');
  const [entryError, setEntryError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<AffiliateDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkResult, setLinkResult] = useState<LinkResult | null>(null);
  const [copied, setCopied] = useState(false);

  const [target, setTarget] = useState<ShareTarget>('product');
  const [productId, setProductId] = useState(initialProductId);
  const [customMessage, setCustomMessage] = useState('');
  const [utm, setUtm] = useState('');

  const { status: flexStatus, shareUrl: flexShareUrl, executeFlexShare } = useLineFlexShare(tenant);

  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  const aliveRef = useRef(true);
  const seqRef = useRef(0);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      seqRef.current += 1;
    };
  }, []);
  const isFresh = useCallback((seq: number) => aliveRef.current && seqRef.current === seq, []);

  const load = useCallback(async (guard: (seq: number) => boolean = isFresh) => {
    const seq = ++seqRef.current;
    setUiState((prev) => (prev === 'LIFF_INIT' ? 'LIFF_INIT' : 'LOADING'));
    setError(null);
    try {
      const data = await affiliateApi(tenant).dashboard();
      if (!guard(seq)) return;
      setDashboard(data);
      cacheAffiliateCode(data.affiliateCode);
      setUiState('IDLE');
    } catch (e) {
      if (!guard(seq)) return;
      setError(e instanceof Error ? e.message : 'โหลดข้อมูลแชร์ไม่สำเร็จ');
      setUiState('ERROR');
    }
  }, [tenant, isFresh]);

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  useEffect(() => {
    if (isEntry) return;
    let active = true;
    void load((seq) => active && isFresh(seq));
    return () => {
      active = false;
    };
  }, [load, isFresh, isEntry]);

  useEffect(() => {
    if (!isEntry || !refToken) return;
    let cancelled = false;
    const run = async (): Promise<void> => {
      if (ref) persistAffiliateAttribution(ref);
      setEntryState('LOADING');
      try {
        const res = await fetch('/api/v1/share/track-click', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refToken }),
        });
        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          affiliateCode?: string;
          productId?: string;
        } | null;
        if (cancelled) return;
        if (data?.affiliateCode) persistAffiliateAttribution(data.affiliateCode);
        if (!data?.success || !data?.productId) {
          setEntryState('ERROR');
          setEntryError('เปิดลิงก์ที่เพื่อนแชร์มาไม่ได้');
          return;
        }
        setEntryState('SUCCESS');
        router.replace(`/pdp/${data.productId}?refToken=${encodeURIComponent(refToken)}`);
      } catch {
        if (!cancelled) {
          setEntryState('ERROR');
          setEntryError('เปิดลิงก์ที่เพื่อนแชร์มาไม่ได้');
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [isEntry, refToken, ref, router]);

  async function createLink() {
    const seq = ++seqRef.current;
    setBusy(true);
    setUiState('LOADING');
    setError(null);
    try {
      const res = await affiliateApi(tenant).referralLink({
        targetType: target,
        targetId: productId || undefined,
        customMessage: customMessage || undefined,
        utmCampaign: utm || undefined,
      });
      if (!isFresh(seq)) return;
      setLinkResult(res as LinkResult);
      setUiState('SUCCESS');
    } catch (e) {
      if (!isFresh(seq)) return;
      setError(e instanceof Error ? e.message : 'สร้างลิงก์ไม่สำเร็จ');
      setUiState('ERROR');
    } finally {
      if (isFresh(seq)) setBusy(false);
    }
  }

  async function shareToLine() {
    const pid = productId || target;
    setBusy(true);
    setError(null);
    setUiState('LOADING');
    try {
      await executeFlexShare(pid, target.toUpperCase(), customMessage || undefined);
      if (!isFresh(++seqRef.current)) return;
      setUiState('SUCCESS');
    } catch (e) {
      if (!aliveRef.current) return;
      setError(e instanceof Error ? e.message : 'ส่งใน LINE ไม่สำเร็จ');
      setUiState('ERROR');
    } finally {
      if (aliveRef.current) setBusy(false);
    }
  }

  async function copyLink(url: string) {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
    setUiState('SUCCESS');
  }

  const shareUrl = linkResult?.signedUrl ?? dashboard?.referralLink ?? flexShareUrl ?? '';

  if (isEntry) {
    if (entryState === 'ERROR') {
      return (
        <div className={styles.page} data-state="ERROR">
          <main id="share-main" className={styles.main}>
            <div className={styles.stateCard} role="alert">
              <h2 className={styles.stateTitle}>เปิดลิงก์ที่เพื่อนแชร์มาไม่ได้</h2>
              <p className={styles.stateText}>{entryError ?? 'ลิงก์อาจหมดอายุ ลองขอให้เพื่อนส่งใหม่นะ'}</p>
              <div className={styles.stateActions}>
                <button type="button" className={styles.retryBtn} onClick={() => router.replace('/store')}>กลับหน้าหลัก</button>
              </div>
            </div>
          </main>
        </div>
      );
    }
    return (
      <div className={styles.page} data-state="LOADING">
        <main id="share-main" className={styles.main}>
          <div className={styles.stateCard} aria-busy="true">
            <div className={styles.loadingRow}>
              <span className={styles.spinner} aria-hidden="true" />
              <span>กำลังเปิดสิ่งที่เพื่อนแชร์มา…</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.page} data-state={uiState}>
      <a className={styles.skipLink} href="#share-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="กลับหน้า Hub">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9"/></svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Share &amp; Referral Studio</small>
          </span>
        </Link>
        <div className={styles.topActions}>
          <Link href="/search" className={styles.iconLink} aria-label="ค้นหา">
            <Icon name="search" />
            <span className={styles.iconLinkLabel}>ค้นหา</span>
          </Link>
          <Link href="/cart" className={styles.iconLink} aria-label={`ตะกร้าสินค้า ${cartCount} รายการ`}>
            <Icon name="cart" />
            <span className={styles.iconLinkLabel}>ตะกร้า</span>
            {cartCount > 0 ? <span className={styles.cartBadge} aria-hidden="true">{cartCount}</span> : null}
          </Link>
        </div>
      </header>

      <div className={styles.utilityRow} aria-label="บริบทการใช้งาน">
        <div className={styles.utilityMeta}>
          <span className={styles.utilityPill}>Shell: <strong>Web / LINE LIFF</strong></span>
          <span className={styles.utilityPill}>Locale: <strong>TH</strong></span>
          <span className={styles.utilityPill}>Currency: <strong>THB</strong></span>
          <span className={styles.utilityPill}>Tenant: <strong>{tenant}</strong></span>
        </div>
        <div className={styles.utilityMeta}>
          <span>ลิงก์แชร์และ Attribution จากข้อมูลจริง (SSOT)</span>
        </div>
      </div>

      <main id="share-main" className={styles.main} tabIndex={-1}>
        <div className={styles.layout}>
          <div className={styles.contentCol}>
            <section className={styles.hero} aria-labelledby="share-title">
              <p className={styles.heroEyebrow}>
                <Icon name="spark" />
                SOVEREIGN SHARE STUDIO
              </p>
              <h1 id="share-title" className={styles.heroTitle}>ศูนย์สร้างและจัดการลิงก์แชร์</h1>
              <p className={styles.heroLead}>
                สร้างลิงก์แชร์ที่ตรวจสอบได้ แชร์ผ่าน LINE หรือคัดลอกลิงก์ พร้อม QR Code
                และตัวอย่าง OG/Flex Card โดยข้อมูล Attribution และเงื่อนไขการปลดล็อกสิทธิ์อ้างอิงจากระบบจริง
              </p>
              <div className={styles.heroActions}>
                <button type="button" className={styles.primaryBtn} onClick={() => void createLink()} disabled={busy}>
                  {busy ? 'กำลังสร้าง...' : 'สร้างลิงก์ใหม่'}
                </button>
                <Link href="/share/preview" className={styles.secondaryBtn}>เปิดหน้าตรวจทาน</Link>
                <Link href="/campaigns" className={styles.ghostBtn}>ดูแคมเปญ</Link>
              </div>
              <div className={styles.heroStats} aria-label="สรุปสถานะแชร์">
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>สถานะหน้า</span>
                  <span className={`${styles.statValue} ${styles.statValueEmerald}`}>{uiState}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>สถานะ LINE Share</span>
                  <span className={styles.statValue}>{flexStatus}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>รหัส Affiliate</span>
                  <span className={styles.statValue}>{dashboard?.affiliateCode ?? '—'}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>ตะกร้าปัจจุบัน</span>
                  <span className={`${styles.statValue} ${styles.statValueGold}`}>{cartCount} ชิ้น</span>
                </div>
              </div>
            </section>

            {uiState === 'LIFF_INIT' && (
              <section className={styles.stateCard} aria-label="กำลังเริ่มต้น" aria-busy="true">
                <div className={styles.loadingRow}>
                  <span className={styles.spinner} aria-hidden="true" />
                  <span>กำลังเตรียมข้อมูลแชร์...</span>
                </div>
              </section>
            )}

            {uiState === 'LOADING' && !dashboard && (
              <section className={styles.stateCard} aria-label="กำลังโหลด" aria-busy="true">
                <div className={styles.loadingRow}>
                  <span className={styles.spinner} aria-hidden="true" />
                  <span>กำลังโหลดข้อมูลแชร์ล่าสุด...</span>
                </div>
              </section>
            )}

            {uiState === 'ERROR' && (
              <section className={`${styles.stateCard}`} aria-label="เกิดข้อผิดพลาด" role="alert">
                <h2 className={styles.stateTitle}>ไม่สามารถโหลด/สร้างลิงก์แชร์ได้</h2>
                <p className={styles.stateText}>{error ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'}</p>
                <div className={styles.stateActions}>
                  <button type="button" className={styles.retryBtn} onClick={() => void load()}>ลองใหม่</button>
                  <Link href="/storefront" className={styles.secondaryBtn}>กลับหน้าร้านค้า</Link>
                </div>
              </section>
            )}

            <section className={styles.section} aria-labelledby="share-target-title" data-testid="share-target">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="share-target-title" className={styles.sectionTitle}>เลือกเป้าหมายการแชร์</h2>
                  <p className={styles.sectionLead}>เลือกสิ่งที่ต้องการแชร์ กำหนดข้อความ และ UTM/แคมเปญก่อนสร้างลิงก์</p>
                </div>
              </div>
              <div className={styles.targetGrid} role="group" aria-label="เป้าหมายการแชร์">
                {TARGETS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`${styles.targetBtn} ${target === t.key ? styles.targetBtnActive : ''}`}
                    onClick={() => setTarget(t.key)}
                    aria-pressed={target === t.key}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label htmlFor="share-product-id" className={styles.previewMeta}>รหัสสินค้า/เป้าหมาย (ถ้ามี)</label>
                <input
                  id="share-product-id"
                  className={styles.input}
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  placeholder="productId หรือ slug ที่ต้องการแชร์"
                />
                <label htmlFor="share-message" className={styles.previewMeta}>ข้อความที่ต้องการแนบ</label>
                <textarea
                  id="share-message"
                  className={styles.textarea}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="ข้อความสำหรับ Flex Card / LINE"
                />
                <label htmlFor="share-utm" className={styles.previewMeta}>UTM / แคมเปญ</label>
                <input
                  id="share-utm"
                  className={styles.input}
                  value={utm}
                  onChange={(e) => setUtm(e.target.value)}
                  placeholder="utm_campaign=... (ไม่บังคับ)"
                />
              </div>
            </section>

            <section className={styles.section} aria-labelledby="share-channel-title" data-testid="share-channel">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="share-channel-title" className={styles.sectionTitle}>ช่องทางการส่งต่อ</h2>
                  <p className={styles.sectionLead}>คัดลอกลิงก์ ส่งใน LINE ดาวน์โหลด QR หรือเปิดหน้าตรวจทาน</p>
                </div>
              </div>
              <div className={styles.channelGrid}>
                <button
                  type="button"
                  className={styles.channelBtn}
                  data-testid="share-copy"
                  onClick={() => void copyLink(shareUrl)}
                  disabled={!shareUrl}
                >
                  <Icon name="copy" /> {copied ? 'คัดลอกแล้ว!' : 'คัดลอกลิงก์'}
                </button>
                <button
                  type="button"
                  className={styles.channelBtn}
                  onClick={() => void shareToLine()}
                  disabled={busy}
                >
                  <Icon name="share" /> ส่งใน LINE
                </button>
                {linkResult?.qrCodeUrl ? (
                  <a
                    href={linkResult.qrCodeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.channelBtn}
                    data-testid="share-qr"
                  >
                    <Icon name="qr" /> ดาวน์โหลด QR
                  </a>
                ) : (
                  <button
                    type="button"
                    className={styles.channelBtn}
                    data-testid="share-qr"
                    onClick={() => void createLink()}
                    disabled={busy}
                  >
                    <Icon name="qr" /> สร้าง QR Code
                  </button>
                )}
                <Link href="/share/preview" className={styles.channelBtn} data-testid="share-preview">
                  <Icon name="arrow" /> ดูตัวอย่าง /share/preview
                </Link>
              </div>
              {uiState === 'SUCCESS' && (
                <div className={styles.stateCard} role="status" aria-live="polite" style={{ marginTop: 12 }}>
                  <h3 className={styles.stateTitle}>สร้าง/แชร์ลิงก์สำเร็จ</h3>
                  <p className={styles.stateText}>คุณสามารถคัดลอกลิงก์ ดาวน์โหลด QR หรือส่งใน LINE ต่อได้ทันที</p>
                </div>
              )}
            </section>

            <section className={styles.section} aria-labelledby="share-preview-title" data-testid="share-preview">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="share-preview-title" className={styles.sectionTitle}>ตัวอย่าง Open Graph / LINE Flex Card</h2>
                  <p className={styles.sectionLead}>แสดงตัวอย่างลิงก์และ QR แบบสด (Live Preview)</p>
                </div>
              </div>
              <div className={styles.previewCard}>
                <p className={styles.previewTitle}>{dashboard ? 'ลิงก์แชร์ของคุณพร้อมใช้งาน' : 'กำลังเตรียมลิงก์...'}</p>
                <p className={styles.previewMeta}>
                  {shareUrl ? shareUrl : 'สร้างลิงก์เพื่อดู URL ที่จะถูกแชร์'}
                </p>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className={styles.qrBox} data-testid="share-qr">
                    {linkResult?.qrCodeUrl ? (
                      <img src={linkResult.qrCodeUrl} alt="QR Code สำหรับแชร์" />
                    ) : (
                      <span>QR Code</span>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <p className={styles.previewMeta}>เป้าหมาย: {target}</p>
                    <p className={styles.previewMeta}>Attribution: Enroller Lineage Safe</p>
                    <p className={styles.previewMeta}>เงื่อนไข: ปลดล็อกสิทธิ์หลังคำสั่งซื้อเคลียร์ 3 เงื่อนไข</p>
                    <div className={styles.heroActions}>
                      <button type="button" className={styles.primaryBtn} onClick={() => shareUrl && void copyLink(shareUrl)} disabled={!shareUrl}>
                        คัดลอกลิงก์
                      </button>
                      <Link href="/share/preview" className={styles.secondaryBtn}>เปิดหน้าตรวจทาน</Link>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <aside className={styles.rail} aria-label="สรุปสถานะแชร์และทางลัด">
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}><Icon name="shield" /> สถานะสิทธิ์ของคุณ</h2>
              <p className={styles.railText}>
                การสร้างลิงก์และ Attribution ใช้ข้อมูลจริงจากระบบแชร์ เงื่อนไขอาจเปลี่ยนตามสิทธิ์และแคมเปญที่เปิดใช้งาน
              </p>
              {dashboard ? (
                <div className={styles.railList}>
                  <div className={styles.railLink}><span>Referral Link</span><span>{dashboard.referralLink ? 'พร้อม' : '—'}</span></div>
                  <div className={styles.railLink}><span>Flex Status</span><span>{flexStatus}</span></div>
                </div>
              ) : (
                <p className={styles.railText}>กำลังโหลดข้อมูลบัญชี...</p>
              )}
            </div>

            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>เงื่อนไขที่ควรรู้</h2>
              <ul className={styles.railList}>
                <li className={styles.railText}>ลิงก์แชร์ทำหน้าที่บันทึก Attribution เท่านั้น ไม่ทับ binary placements</li>
                <li className={styles.railText}>ปิดการสร้างลิงก์สำหรับสินค้า/แคมเปญที่ถูกระงับจาก /moderation</li>
                <li className={styles.railText}>รองรับ Rate Limit/Cooldown ตามระบบ</li>
              </ul>
            </div>

            <div className={styles.railCard}>
              <h2 className={styles.railTitle}><Icon name="arrow" /> ทางลัดที่เกี่ยวข้อง</h2>
              <div className={styles.railLinks}>
                <Link href="/share/preview" className={styles.railLink}>ตรวจทานลิงก์ <span>Preview</span></Link>
                <Link href="/campaigns" className={styles.railLink}>แคมเปญ <span>สร้างลิงก์</span></Link>
                <Link href="/flash-sale" className={styles.railLink}>Flash Sale <span>ดีล</span></Link>
                <Link href="/storefront" className={styles.railLink}>หน้าร้านค้า <span>Storefront</span></Link>
                <Link href="/verify/certificate/sample-certificate" className={styles.railLink}>ตรวจสอบใบรับรอง <span>Verify</span></Link>
                <Link href="/support" className={styles.railLink}>ขอความช่วยเหลือ <span>Support</span></Link>
                <Link href="/dispute" className={styles.railLink}>ข้อพิพาท <span>Dispute</span></Link>
                <Link href="/consent" className={styles.railLink}>นโยบายความเป็นส่วนตัว <span>PDPA</span></Link>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <nav className={styles.mobileBar} aria-label="เมนูลัดแชร์">
        <Link href="/storefront" className={styles.mobileBarLink}>
          <Icon name="home" />
          <span>ร้านค้า</span>
        </Link>
        <Link href="/search" className={styles.mobileBarLink}>
          <Icon name="search" />
          <span>ค้นหา</span>
        </Link>
        <Link href="/share" className={`${styles.mobileBarLink} ${styles.mobileBarLinkActive}`} aria-current="page">
          <Icon name="share" />
          <span>แชร์</span>
        </Link>
        <Link href="/cart" className={styles.mobileBarLink} aria-label={`ตะกร้า ${cartCount} รายการ`}>
          <Icon name="cart" />
          <span>ตะกร้า</span>
        </Link>
      </nav>
    </div>
  );
}

export function ShareStudio(props: { tenantId?: string }) {
  return (
    <Suspense
      fallback={
        <div className={styles.page} data-state="LIFF_INIT">
          <main id="share-main" className={styles.main}>
            <div className={styles.stateCard} aria-busy="true">
              <div className={styles.loadingRow}>
                <span className={styles.spinner} aria-hidden="true" />
                <span>กำลังเตรียม Share Studio…</span>
              </div>
            </div>
          </main>
        </div>
      }
    >
      <ShareStudioInner {...props} />
    </Suspense>
  );
}

export default ShareStudio;
