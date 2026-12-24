'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CouponSelector } from '@/components/checkout/coupon-selector';
import {
  campaignApi,
  type CampaignUiState,
  type CampaignView,
  type CouponValidateView,
} from '@/lib/campaign/campaign-client';
import { cartStore } from '@/stores/useCartStore';
import styles from './campaigns.module.css';

type CampaignFilter = 'all' | 'discount' | 'shipping' | 'active';

interface Props {
  tenantId?: string;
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
    case 'spark':
      return <svg {...common}><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" /></svg>;
    case 'arrow':
      return <svg {...common}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
    case 'tag':
      return <svg {...common}><path d="M20 13 11 22 2 13V2h11l7 7v4Z" /><circle cx="7.5" cy="7.5" r="1" fill="currentColor" stroke="none" /></svg>;
    case 'clock':
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></svg>;
    case 'shield':
      return <svg {...common}><path d="M12 3 20 6v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V6l8-3Z" /><path d="m9 12 2 2 4-5" /></svg>;
    case 'home':
      return <svg {...common}><path d="m3 10.5 9-7 9 7" /><path d="M5 9.5V21h14V9.5" /></svg>;
    case 'flash':
      return <svg {...common}><path d="M13 2 4 14h7l-1 8 10-12h-7Z" /></svg>;
    case 'share':
      return <svg {...common}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 11 7.6-4.9M8.2 13l7.6 4.9" /></svg>;
    case 'gift':
      return <svg {...common}><path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8" /><path d="M2 8h20v4H2z" /><path d="M12 22V8" /><path d="M12 8H7.5a2.5 2.5 0 1 1 0-5C11 3 12 8 12 8Z" /><path d="M12 8h4.5a2.5 2.5 0 1 0 0-5C13 3 12 8 12 8Z" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

function couponMatchesFilter(couponType: string, filter: CampaignFilter): boolean {
  if (filter === 'all') return true;
  const t = couponType.toUpperCase();
  if (filter === 'shipping') return t.includes('SHIPPING') || t.includes('FREE_SHIP');
  if (filter === 'discount') return !t.includes('SHIPPING');
  if (filter === 'active') return true;
  return true;
}

function campaignHasMatchingCoupon(campaign: CampaignView, filter: CampaignFilter): boolean {
  if (filter === 'all' || filter === 'active') return true;
  if (campaign.coupons.length === 0) return false;
  return campaign.coupons.some((c) => couponMatchesFilter(c.couponType, filter));
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}

function CampaignsInner({ tenantId: tenantProp }: Props) {
  const params = useSearchParams();
  const tenant = tenantProp ?? params.get('tenant') ?? 'default';
  const [state, setState] = useState<CampaignUiState>('LIFF_INIT');
  const [campaigns, setCampaigns] = useState<CampaignView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState<CouponValidateView | null>(null);
  const [filter, setFilter] = useState<CampaignFilter>('all');

  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  // Stale async results (tenant switch / unmount / overlapping actions) must
  // never write state after their request has been superseded.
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
    setState((prev) => (prev === 'LIFF_INIT' ? 'LIFF_INIT' : 'LOADING'));
    setError(null);
    try {
      const rows = await campaignApi(tenant).active();
      if (!guard(seq)) return;
      setCampaigns(rows);
      setState('IDLE');
    } catch (e) {
      if (!guard(seq)) return;
      setError(e instanceof Error ? e.message : 'โหลดแคมเปญไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant, isFresh]);

  useEffect(() => {
    let active = true;
    void load((seq) => active && isFresh(seq));
    return () => {
      active = false;
    };
  }, [load, isFresh]);

  async function validate(
    code: string,
    cartPayload: {
      cartItems: Array<{ productId: string; sellerId: string; productType: string; price: number; quantity: number }>;
      shippingFee: number;
    },
  ): Promise<CouponValidateView | null> {
    const seq = ++seqRef.current;
    setBusy(true);
    setState('LOADING');
    setError(null);
    try {
      const out = await campaignApi(tenant).validate({ couponCode: code, ...cartPayload });
      if (!isFresh(seq)) return null;
      setApplied(out);
      setState('SUCCESS');
      return out;
    } catch (e) {
      if (!isFresh(seq)) return null;
      setError(e instanceof Error ? e.message : 'ตรวจสอบโค้ดไม่สำเร็จ');
      setState('ERROR');
      return null;
    } finally {
      if (isFresh(seq)) setBusy(false);
    }
  }

  async function claim(code: string): Promise<void> {
    const seq = ++seqRef.current;
    setBusy(true);
    setError(null);
    try {
      await campaignApi(tenant).claim(code);
      if (!isFresh(seq)) return;
      setState('SUCCESS');
    } catch (e) {
      if (!isFresh(seq)) return;
      setError(e instanceof Error ? e.message : 'เก็บโค้ดไม่สำเร็จ');
      setState('ERROR');
    } finally {
      if (isFresh(seq)) setBusy(false);
    }
  }

  const eligible = campaigns.flatMap((c) => c.coupons);
  const visibleCampaigns = campaigns.filter((c) => campaignHasMatchingCoupon(c, filter));
  const totalCoupons = eligible.length;
  const activeCampaignCount = campaigns.length;

  const filters: Array<{ key: CampaignFilter; label: string }> = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'active', label: 'กำลังเปิดใช้งาน' },
    { key: 'discount', label: 'คูปองส่วนลด' },
    { key: 'shipping', label: 'คูปองส่งฟรี' },
  ];

  return (
    <div className={styles.page} data-state={state}>
      <a className={styles.skipLink} href="#campaigns-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="กลับหน้า Hub">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9"/></svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Campaigns / Promotions</small>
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
          <span>ข้อมูลแคมเปญ/คูปอง/ระยะเวลา/สิทธิ์จากระบบจริง (SSOT) · ซ่อนรายการที่ถูกระงับทันที</span>
        </div>
      </div>

      <main id="campaigns-main" className={styles.main} tabIndex={-1}>
        <div className={styles.layout}>
          <div className={styles.contentCol}>
            <section className={styles.hero} aria-labelledby="campaigns-title">
              <p className={styles.heroEyebrow}>
                <Icon name="spark" />
                SOVEREIGN CAMPAIGN HUB
              </p>
              <h1 id="campaigns-title" className={styles.heroTitle}>แคมเปญและโปรโมชันที่พร้อมใช้งานสำหรับคุณ</h1>
              <p className={styles.heroLead}>
                รวมแคมเปญ คูปอง และสิทธิพิเศษที่เปิดอยู่ในขณะนี้
                โดยเงื่อนไขส่วนลด ระยะเวลา และสิทธิ์การใช้งานอ้างอิงจากข้อมูลจริงของระบบ
                เพื่อให้คุณเลือกใช้โปรโมชันได้อย่างมั่นใจและโปร่งใส
              </p>
              <div className={styles.heroActions}>
                <Link href="/catalog" className={styles.primaryBtn}>เลือกสินค้าที่เข้าร่วม</Link>
                <Link href="/flash-sale" className={styles.secondaryBtn}>ดู Flash Sale</Link>
              </div>
              <div className={styles.heroStats} aria-label="สรุปแคมเปญ">
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>แคมเปญที่โหลดได้</span>
                  <span className={styles.statValue}>{activeCampaignCount} รายการ</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>คูปองที่พร้อมตรวจสอบ</span>
                  <span className={`${styles.statValue} ${styles.statValueGold}`}>{totalCoupons} รายการ</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>สถานะหน้า</span>
                  <span className={`${styles.statValue} ${styles.statValueEmerald}`}>{state}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>ตะกร้าปัจจุบัน</span>
                  <span className={styles.statValue}>{cartCount} ชิ้น</span>
                </div>
              </div>
            </section>

            <section className={styles.filterBar} aria-label="ตัวกรองแคมเปญ">
              <div className={styles.filterHead}>
                <div>
                  <h2 className={styles.filterTitle}>คัดกรองแคมเปญ</h2>
                  <p className={styles.filterNote}>กรองจากข้อมูลคูปองและแคมเปญที่ระบบส่งกลับมาในขณะนี้</p>
                </div>
                <span className={styles.utilityPill}>ผลลัพธ์: <strong>{visibleCampaigns.length}</strong></span>
              </div>
              <div className={styles.filterPills} role="tablist" aria-label="ประเภทแคมเปญ">
                {filters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === f.key}
                    className={`${styles.filterPill} ${filter === f.key ? styles.filterPillActive : ''}`}
                    onClick={() => setFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </section>

            {state === 'LIFF_INIT' && (
              <section className={styles.section} aria-label="กำลังเริ่มต้น" aria-busy="true">
                <div className={styles.skeletonHero} />
                <div className={styles.grid}>
                  <div className={styles.skeletonCard} />
                  <div className={styles.skeletonCard} />
                </div>
                <p className={styles.srOnly}>กำลังเตรียมข้อมูลแคมเปญ</p>
              </section>
            )}

            {state === 'LOADING' && campaigns.length === 0 && (
              <section className={styles.stateCard} aria-label="กำลังโหลด" aria-busy="true">
                <div className={styles.loadingRow}>
                  <span className={styles.spinner} aria-hidden="true" />
                  <span>กำลังโหลดแคมเปญและคูปองล่าสุด...</span>
                </div>
              </section>
            )}

            {state === 'ERROR' && campaigns.length === 0 && (
              <section className={styles.stateCard + ' ' + styles.errorCard} aria-label="เกิดข้อผิดพลาด">
                <h2 className={styles.stateTitle}>ไม่สามารถโหลดแคมเปญได้</h2>
                <p className={styles.errorText} role="alert">{error ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'}</p>
                <div className={styles.retryRow}>
                  <button type="button" className={styles.retryBtn} onClick={() => void load()}>
                    ลองใหม่
                  </button>
                  <Link href="/storefront" className={styles.secondaryBtn}>กลับหน้าร้านค้า</Link>
                </div>
              </section>
            )}

            {(state === 'IDLE' || state === 'SUCCESS' || (state === 'LOADING' && campaigns.length > 0) || (state === 'ERROR' && campaigns.length > 0)) && (
              <section className={styles.section} aria-labelledby="campaign-grid-title">
                <div className={styles.sectionHead}>
                  <div>
                    <h2 id="campaign-grid-title" className={styles.sectionTitle}>แคมเปญที่เปิดอยู่</h2>
                    <p className={styles.sectionLead}>เลือกดูรายละเอียดแคมเปญ เก็บโค้ด หรือใช้โค้ดกับรายการสินค้าในตะกร้าของคุณ</p>
                  </div>
                  <Link href="/campaigns" className={styles.sectionLink}>
                    รีเฟรชรายการ <Icon name="arrow" />
                  </Link>
                </div>

                {state === 'LOADING' && campaigns.length > 0 && (
                  <div className={styles.loadingRow} aria-live="polite">
                    <span className={styles.spinner} aria-hidden="true" />
                    <span>กำลังอัปเดตสถานะคูปอง...</span>
                  </div>
                )}

                {state === 'ERROR' && error && campaigns.length > 0 && (
                  <div className={styles.errorCard + ' ' + styles.stateCard} role="alert">
                    <p className={styles.errorText}>{error}</p>
                    <div className={styles.retryRow}>
                      <button type="button" className={styles.retryBtn} onClick={() => void load()}>ลองใหม่</button>
                    </div>
                  </div>
                )}

                {state === 'SUCCESS' && applied && (
                  <div className={styles.stateCard} role="status" aria-live="polite">
                    <h3 className={styles.stateTitle}>ใช้คูปองสำเร็จ</h3>
                    <p className={styles.stateText}>
                      ระบบตรวจสอบคูปองแล้ว คุณสามารถนำส่วนลดไปใช้ต่อในขั้นตอนชำระเงินได้
                    </p>
                  </div>
                )}

                {visibleCampaigns.length === 0 ? (
                  <div className={styles.emptyCard}>
                    <h3 className={styles.emptyTitle}>ยังไม่มีแคมเปญในตัวกรองนี้</h3>
                    <p className={styles.emptyText}>
                      ลองเปลี่ยนตัวกรอง หรือกลับไปดูสินค้าทั้งหมดที่หน้าร้านค้าและแคตตาล็อก
                    </p>
                    <div className={styles.heroActions} style={{ justifyContent: 'center' }}>
                      <button type="button" className={styles.secondaryBtn} onClick={() => setFilter('all')}>ดูทั้งหมด</button>
                      <Link href="/storefront" className={styles.primaryBtn}>ไปหน้าร้านค้า</Link>
                    </div>
                  </div>
                ) : (
                  <div className={styles.grid}>
                    {visibleCampaigns.map((c) => {
                      const couponCount = c.coupons.length;
                      const firstEnd = c.coupons.map((x) => x.endDate).find(Boolean) ?? null;
                      const endLabel = formatDate(firstEnd);
                      return (
                        <article key={c.slug} className={styles.campaignCard} data-testid="campaign-card" data-slug={c.slug}>
                          <div className={styles.cardMedia}>
                            {c.bannerImageUrl ? (
                              <img src={c.bannerImageUrl} alt={c.name} loading="lazy" />
                            ) : (
                              <div className={styles.cardMediaFallback}>
                                <Icon name="gift" />
                                <span>แคมเปญจาก Sovereign Apex</span>
                              </div>
                            )}
                            <div className={styles.cardBadgeRow}>
                              <span className={`${styles.badge} ${styles.badgeLive}`}>ACTIVE</span>
                              <span className={`${styles.badge} ${styles.badgeGold}`}>{couponCount} คูปอง</span>
                            </div>
                          </div>
                          <div className={styles.cardBody}>
                            <h3 className={styles.cardTitle}>{c.name}</h3>
                            <p className={styles.cardDesc}>
                              {c.description || 'แคมเปญพิเศษจากร้านค้า ตรวจสอบเงื่อนไขและสิทธิ์การใช้งานก่อนชำระเงิน'}
                            </p>
                            <div className={styles.cardMeta}>
                              <span className={styles.metaChip}><Icon name="tag" /> <strong>{couponCount}</strong> สิทธิ์</span>
                              {endLabel ? (
                                <span className={styles.metaChip}><Icon name="clock" /> ถึง {endLabel}</span>
                              ) : (
                                <span className={styles.metaChip}><Icon name="clock" /> ตรวจสอบรอบจากระบบ</span>
                              )}
                            </div>
                            <div className={styles.cardActions}>
                              <Link href={`/catalog?campaign=${encodeURIComponent(c.slug)}`} className={styles.cardBtnPrimary}>เลือกสินค้า</Link>
                              <Link href="/cart" className={styles.cardBtnSecondary}>ไปตะกร้า</Link>
                              <Link href={`/share/preview?campaign=${encodeURIComponent(c.slug)}`} className={styles.cardBtnSecondary}>ตัวอย่างแชร์</Link>
                              <Link href="/share" className={styles.cardBtnSecondary} aria-label={`แชร์แคมเปญ ${c.name}`}>
                                <Icon name="share" />
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <section className={styles.couponSection} aria-labelledby="coupon-title">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="coupon-title" className={styles.sectionTitle}>ใช้โค้ดหรือเก็บคูปอง</h2>
                  <p className={styles.sectionLead}>
                    กรอกโค้ดที่ได้รับ หรือเก็บคูปองจากรายการที่พร้อมใช้งาน ระบบจะตรวจสอบเงื่อนไขจากเซิร์ฟเวอร์ก่อนนำไปใช้
                  </p>
                </div>
              </div>
              <div className={styles.couponArea}>
                <CouponSelector
                  eligible={eligible}
                  busy={busy}
                  error={state === 'ERROR' ? error : null}
                  applied={applied}
                  onValidate={validate}
                  onClaim={claim}
                  onApplyDiscount={setApplied}
                />
              </div>
            </section>
          </div>

          <aside className={styles.rail} aria-label="สรุปสถานะแคมเปญและทางลัด">
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}><Icon name="shield" /> สถานะสิทธิ์ของคุณ</h2>
              <p className={styles.railText}>
                การตรวจสอบและการเก็บคูปองใช้ข้อมูลจริงจากระบบแคมเปญ ผลลัพธ์อาจเปลี่ยนตามเงื่อนไข เวลา และสิทธิ์ที่เหลืออยู่
              </p>
              {applied ? (
                <div className={styles.appliedBox} aria-live="polite">
                  <span className={styles.appliedLabel}>ผลการตรวจสอบล่าสุด</span>
                  <span className={styles.appliedValue}>ประหยัด {applied.totalDiscountAmount.toLocaleString('th-TH')} บาท</span>
                  <span className={styles.appliedSub}>ยอดสุทธิหลังใช้คูปอง {applied.netAmount.toLocaleString('th-TH')} บาท</span>
                </div>
              ) : (
                <div className={styles.appliedBox}>
                  <span className={styles.appliedLabel}>ยังไม่มีคูปองที่ถูกใช้</span>
                  <span className={styles.appliedSub}>เลือกโค้ดจากรายการหรือกรอกโค้ดเพื่อเริ่มตรวจสอบ</span>
                </div>
              )}
            </div>

            <div className={styles.railCard}>
              <h2 className={styles.railTitle}><Icon name="clock" /> เงื่อนไขที่ควรรู้</h2>
              <ul className={styles.railList}>
                <li>ส่วนลดและสิทธิ์ถูกคำนวณจากระบบจริงตอนตรวจสอบโค้ด</li>
                <li>บางแคมเปญอาจมีเงื่อนไขสินค้า จำนวน หรือช่วงเวลาจำกัด</li>
                <li>เมื่อพร้อมชำระเงิน ดำเนินการต่อที่ <Link href="/checkout">/checkout</Link> และอัปโหลดสลิปที่ <Link href="/checkout/slip-upload">/checkout/slip-upload</Link> (รวมเงื่อนไข HR-06 ตามระบบตรวจสอบ)</li>
                <li>คง Attribution (enroller / campaign) จาก /resolve โดยไม่ทับ binary_placements หรือสร้าง Loop ใน Lineage</li>
              </ul>
            </div>

            <div className={styles.railCard}>
              <h2 className={styles.railTitle}><Icon name="arrow" /> ทางลัดที่เกี่ยวข้อง</h2>
              <div className={styles.railLinks}>
                <Link href="/flash-sale" className={styles.railLink}>Flash Sale <span>ดีลจำกัดเวลา</span></Link>
                <Link href="/group-buy/active" className={styles.railLink}>Group Buy <span>ห้องรวมกลุ่ม</span></Link>
                <Link href="/cart" className={styles.railLink}>ตะกร้าสินค้า <span>{cartCount} ชิ้น</span></Link>
                <Link href="/recommendations" className={styles.railLink}>สินค้าแนะนำ <span>คัดมาให้คุณ</span></Link>
                <Link href="/verify/certificate/sample-certificate" className={styles.railLink}>ตรวจสอบใบรับรอง <span>Verify</span></Link>
                <Link href="/support" className={styles.railLink}>ขอความช่วยเหลือ <span>Support</span></Link>
                <Link href="/dispute" className={styles.railLink}>ข้อพิพาท <span>Dispute</span></Link>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <nav className={styles.mobileBar} aria-label="เมนูลัดแคมเปญ">
        <Link href="/storefront" className={styles.mobileBarLink}>
          <Icon name="home" />
          <span>ร้านค้า</span>
        </Link>
        <Link href="/campaigns" className={`${styles.mobileBarLink} ${styles.mobileBarLinkActive}`} aria-current="page">
          <Icon name="spark" />
          <span>แคมเปญ</span>
        </Link>
        <Link href="/flash-sale" className={styles.mobileBarLink}>
          <Icon name="flash" />
          <span>Flash Sale</span>
        </Link>
        <Link href="/cart" className={styles.mobileBarLink}>
          <Icon name="cart" />
          <span>ตะกร้า</span>
        </Link>
      </nav>
    </div>
  );
}

export function CampaignsHub(props: Props) {
  return (
    <Suspense
      fallback={
        <div className={styles.page} data-state="LIFF_INIT">
          <main id="campaigns-main" className={styles.main}>
            <div className={styles.stateCard} aria-busy="true">
              <div className={styles.loadingRow}>
                <span className={styles.spinner} aria-hidden="true" />
                <span>กำลังโหลดแคมเปญ…</span>
              </div>
            </div>
          </main>
        </div>
      }
    >
      <CampaignsInner {...props} />
    </Suspense>
  );
}

export default CampaignsHub;
