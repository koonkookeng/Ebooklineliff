'use client';

import React, { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFlashSale } from '@/hooks/useFlashSale';
import { CountdownTimer } from './CountdownTimer';
import { cartStore } from '@/stores/useCartStore';
import styles from './flash-sale.module.css';

type RoundFilter = 'open' | 'upcoming' | 'ended';
type CategoryFilter = 'all' | 'ebook' | 'course' | 'bundle' | 'physical';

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

function FlashSaleInner({ tenantId: tenantProp }: Props) {
  const params = useSearchParams();
  const tenant = tenantProp ?? params.get('tenant') ?? 'default';
  // Real backend wiring: useFlashSale -> flashApi(tenant).campaign()/reserve()
  const { status, error, campaign, lock, reserve, retry } = useFlashSale(tenant);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [holdMsg, setHoldMsg] = useState<string | null>(null);
  const [round, setRound] = useState<RoundFilter>('open');
  const [category, setCategory] = useState<CategoryFilter>('all');

  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  const handleReserve = useCallback(
    async (productId: string) => {
      if (busyId) return;
      setBusyId(productId);
      try {
        const r = await reserve(productId);
        if (r.reservationToken && r.expiresAt) {
          setHoldMsg(`จอง ${productId} สำเร็จ — ชำระใน 10 นาที (ถึง ${r.expiresAt})`);
        } else {
          setHoldMsg('จองไม่สำเร็จ — สินค้าอาจหมดแล้ว');
        }
      } catch (e) {
        setHoldMsg((e as Error).message);
      } finally {
        setBusyId(null);
      }
    },
    [busyId, reserve],
  );

  const rounds: Array<{ key: RoundFilter; label: string }> = [
    { key: 'open', label: 'กำลังเปิดขาย' },
    { key: 'upcoming', label: 'กำลังจะเริ่ม' },
    { key: 'ended', label: 'สิ้นสุดแล้ว' },
  ];

  const categories: Array<{ key: CategoryFilter; label: string }> = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'ebook', label: 'E-Book' },
    { key: 'course', label: 'Course' },
    { key: 'bundle', label: 'Creator Bundle' },
    { key: 'physical', label: 'Physical/Hybrid' },
  ];

  const showSkeleton = status === 'LIFF_INIT' || (status === 'LOADING' && !campaign);
  const showError = status === 'ERROR' && !campaign;
  const showEmpty = !campaign && status === 'IDLE';
  const showGrid = !!campaign;

  return (
    <div className={styles.page} data-state={status}>
      <a className={styles.skipLink} href="#flash-sale-main">
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <header className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="กลับหน้า Hub">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9" />
            </svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Flash Sale / Limited Time</small>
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
          <span>ข้อมูล Flash Sale มาจากระบบจริง (SSOT) — ห้ามคำนวณส่วนลดฝั่ง Client</span>
        </div>
      </div>

      <main id="flash-sale-main" className={styles.main} tabIndex={-1}>
        <div className={styles.layout}>
          <div className={styles.contentCol}>
            <section className={styles.hero} aria-labelledby="flash-sale-title">
              <p className={styles.heroEyebrow}>
                <Icon name="flash" />
                SOVEREIGN FLASH SALE
              </p>
              <h1 id="flash-sale-title" className={styles.heroTitle}>
                แฟลชเซลล์แบบจำกัดเวลา
              </h1>
              <p className={styles.heroLead}>
                ดีลพิเศษที่มีจำนวนจำกัดและเวลาจำกัด ราคา โควตาคงเหลือ และสถานะ SOLD_OUT / ENDED
                มาจาก Server Clock และ Atomic Reservation/Ledger เท่านั้น
              </p>
              <div className={styles.heroActions}>
                <Link href="/storefront" className={styles.primaryBtn}>
                  กลับหน้าร้านค้า
                </Link>
                <Link href="/campaigns" className={styles.secondaryBtn}>
                  ดูแคมเปญ
                </Link>
              </div>

              {campaign && (
                <div className={styles.countdownBlock} aria-label="ตัวนับถอยหลัง">
                  <span className={styles.countdownLabel}>ตัวนับถอยหลัง (Server-Synced)</span>
                  <CountdownTimer targetEndTime={campaign.endTime} primaryColor="var(--primary-color)" />
                  <span className={styles.countdownLabel}>
                    รอบ: {campaign.title} · เวลาเซิร์ฟเวอร์ {campaign.serverCurrentTime}
                  </span>
                </div>
              )}

              <div className={styles.heroStats} aria-label="สรุป Flash Sale">
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>รายการในรอบ</span>
                  <span className={styles.statValue}>{campaign?.items.length ?? 0} รายการ</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>สถานะรอบ</span>
                  <span className={`${styles.statValue} ${styles.statValueEmerald}`}>{campaign?.status ?? status}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>สถานะหน้า</span>
                  <span className={`${styles.statValue} ${styles.statValueGold}`}>{status}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>ตะกร้าปัจจุบัน</span>
                  <span className={styles.statValue}>{cartCount} ชิ้น</span>
                </div>
              </div>
            </section>

            <section className={styles.filterBar} aria-label="รอบและตัวกรอง Flash Sale">
              <div className={styles.filterHead}>
                <div>
                  <h2 className={styles.filterTitle}>Session Switcher & Filter Strip</h2>
                  <p className={styles.filterNote}>สลับรอบแฟลชเซลล์และกรองหมวดหมู่สินค้า</p>
                </div>
                <span className={styles.utilityPill}>ผลลัพธ์: <strong>{campaign?.items.length ?? 0}</strong></span>
              </div>
              <div className={styles.roundTabs} role="tablist" aria-label="รอบแฟลชเซลล์">
                {rounds.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    role="tab"
                    aria-selected={round === r.key}
                    className={`${styles.roundTab} ${round === r.key ? styles.roundTabActive : ''}`}
                    onClick={() => setRound(r.key)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className={styles.filterPills} role="tablist" aria-label="หมวดหมู่สินค้า">
                {categories.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="tab"
                    aria-selected={category === c.key}
                    className={`${styles.filterPill} ${category === c.key ? styles.filterPillActive : ''}`}
                    onClick={() => setCategory(c.key)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </section>

            {showSkeleton && (
              <section className={styles.section} aria-label="กำลังโหลด" aria-busy="true">
                <div className={styles.skeletonHero} />
                <div className={styles.grid}>
                  <div className={styles.skeletonCard} />
                  <div className={styles.skeletonCard} />
                  <div className={styles.skeletonCard} />
                </div>
                <p className={styles.srOnly}>กำลังเตรียมข้อมูล Flash Sale</p>
              </section>
            )}

            {showError && (
              <section className={`${styles.stateCard} ${styles.errorCard}`} aria-label="เกิดข้อผิดพลาด">
                <h2 className={styles.stateTitle}>ไม่สามารถโหลด Flash Sale ได้</h2>
                <p className={styles.errorText} role="alert">{error ?? 'โหลดแคมเปญไม่สำเร็จ'}</p>
                <div className={styles.retryRow}>
                  <button type="button" className={styles.retryBtn} onClick={() => void retry()}>
                    ลองใหม่
                  </button>
                  <Link href="/storefront" className={styles.secondaryBtn}>กลับหน้าร้านค้า</Link>
                </div>
              </section>
            )}

            {showEmpty && (
              <section className={styles.emptyCard} aria-label="ไม่มีแคมเปญ">
                <h2 className={styles.emptyTitle}>ยังไม่มีแคมเปญ Flash Sale ขณะนี้</h2>
                <p className={styles.emptyText}>
                  เมื่อมีรอบใหม่ ระบบจะแสดงที่นี่ หรือกลับไปเลือกสินค้าได้ที่หน้าร้านค้าและแคตตาล็อก
                </p>
                <div className={styles.heroActions} style={{ justifyContent: 'center' }}>
                  <Link href="/storefront" className={styles.primaryBtn}>ไปหน้าร้านค้า</Link>
                  <Link href="/catalog" className={styles.secondaryBtn}>ดูแคตตาล็อก</Link>
                  <Link href="/recommendations" className={styles.secondaryBtn}>สินค้าแนะนำ</Link>
                  <Link href="/support" className={styles.ghostBtn}>ช่วยเหลือ</Link>
                </div>
              </section>
            )}

            {status === 'LOADING' && campaign && (
              <div className={styles.loadingRow} aria-live="polite">
                <span className={styles.spinner} aria-hidden="true" />
                <span>กำลังอัปเดตสถานะ Flash Sale...</span>
              </div>
            )}

            {status === 'ERROR' && error && campaign && (
              <div className={`${styles.stateCard} ${styles.errorCard}`} role="alert">
                <p className={styles.errorText}>{error}</p>
                <div className={styles.retryRow}>
                  <button type="button" className={styles.retryBtn} onClick={() => void retry()}>ลองใหม่</button>
                </div>
              </div>
            )}

            {status === 'SUCCESS' && holdMsg && (
              <div className={styles.stateCard} role="status" aria-live="polite">
                <h3 className={styles.stateTitle}>จองสิทธิ์สำเร็จ</h3>
                <p className={styles.stateText}>{holdMsg}</p>
              </div>
            )}

            {showGrid && campaign && (
              <section className={styles.section} aria-labelledby="flash-grid-title">
                <div className={styles.sectionHead}>
                  <div>
                    <h2 id="flash-grid-title" className={styles.sectionTitle}>Main Flash Sale Grid</h2>
                    <p className={styles.sectionLead}>เลือกดูรายละเอียด ดูตัวอย่าง แชร์ลิงก์ หรือจองสิทธิ์/ซื้อทันที</p>
                  </div>
                  <Link href="/flash-sale" className={styles.sectionLink}>
                    รีเฟรชรายการ <Icon name="arrow" />
                  </Link>
                </div>

                {holdMsg && (
                  <p className={styles.stateText} role="status" aria-live="polite">
                    {holdMsg}
                  </p>
                )}

                <div className={styles.grid}>
                  {campaign.items.map((item) => {
                    const busy = busyId === item.productId;
                    const soldPct =
                      item.allocatedStock > 0
                        ? Math.min(100, Math.round((item.soldQty / item.allocatedStock) * 100))
                        : 0;
                    return (
                      <article key={item.productId} className={styles.flashCard} data-testid="flash-card">
                        <div className={styles.cardMedia}>
                          {item.coverImageUrl ? (
                            <img src={item.coverImageUrl} alt={item.productTitle} loading="lazy" />
                          ) : (
                            <div className={styles.cardMediaFallback}>
                              <Icon name="flash" />
                              <span>Flash Sale จาก Sovereign Apex</span>
                            </div>
                          )}
                          <div className={styles.cardBadgeRow}>
                            <span className={`${styles.badge} ${styles.badgeLive}`}>
                              -{item.discountPercentage}%
                            </span>
                            <span className={`${styles.badge} ${styles.badgeGold}`}>
                              เหลือ {item.remainingStock}
                            </span>
                          </div>
                        </div>
                        <div className={styles.cardBody}>
                          <h3 className={styles.cardTitle}>{item.productTitle}</h3>
                          <div className={styles.priceRow}>
                            <span className={styles.priceFlash}>
                              ฿{item.flashSalePrice.toLocaleString('th-TH')}
                            </span>
                            <span className={styles.priceOriginal}>
                              ฿{item.originalPrice.toLocaleString('th-TH')}
                            </span>
                            <span className={styles.discountPct}>-{item.discountPercentage}%</span>
                          </div>
                          <div className={styles.progressBlock}>
                            <div className={styles.progressHead}>
                              <span>โควตาคงเหลือ</span>
                              <span>{item.remainingStock} / {item.allocatedStock}</span>
                            </div>
                            <div className={styles.progressTrack} role="progressbar" aria-label="โควตาคงเหลือ" aria-valuemin={0} aria-valuemax={100} aria-valuenow={soldPct}>
                              <span className={styles.progressFill} style={{ width: `${soldPct}%` }} />
                            </div>
                          </div>
                          <div className={styles.cardMeta}>
                            <span className={styles.metaChip}>
                              <Icon name="tag" /> <strong>{item.maxPerUser}</strong> ต่อคน
                            </span>
                            <span className={styles.metaChip}>
                              <Icon name="clock" /> {item.remainingStock <= 0 ? 'สินค้าหมดแล้ว' : 'เปิดจอง'}
                            </span>
                          </div>
                          <div className={styles.cardActions}>
                            <Link href={`/pdp/${item.productId}`} className={styles.cardBtnSecondary}>
                              ดูรายละเอียด
                            </Link>
                            <Link href={`/preview/${item.productId}`} className={styles.cardBtnSecondary}>
                              ดูตัวอย่าง
                            </Link>
                            <Link href="/share" className={styles.cardBtnSecondary} aria-label={`แชร์ ${item.productTitle}`}>
                              <Icon name="share" />
                            </Link>
                            <button
                              type="button"
                              className={styles.cardBtnPrimary}
                              disabled={busy || item.remainingStock <= 0}
                              onClick={() => void handleReserve(item.productId)}
                            >
                              {busy ? 'กำลังจอง…' : item.remainingStock <= 0 ? 'สินค้าหมดแล้ว' : 'จองสิทธิ์'}
                            </button>
                            {lock && lock.productId === item.productId ? (
                              <Link href={`/checkout?reservation=${encodeURIComponent(lock.reservationToken)}`} className={styles.cardBtnPrimary}>
                                ซื้อทันที
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <aside className={styles.rail} aria-label="สรุปสิทธิ์ที่จองและทางลัด">
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>
                <Icon name="clock" /> สรุปสิทธิ์ที่จองไว้ชั่วคราว
              </h2>
              <p className={styles.railText}>
                Reservation Timer และสิทธิ์ที่จองมาจากระบบจริง อาจเปลี่ยนตามโควตาและเวลาที่เหลือ
              </p>
              {lock ? (
                <div className={styles.holdBox} aria-live="polite">
                  <span className={styles.holdLabel}>จองแล้ว</span>
                  <span className={styles.holdValue}>{lock.productId}</span>
                  <span className={styles.holdSub}>หมดอายุ {lock.expiresAt}</span>
                </div>
              ) : (
                <div className={styles.holdBox}>
                  <span className={styles.holdLabel}>ยังไม่มีสิทธิ์ที่จอง</span>
                  <span className={styles.holdSub}>กดจองสิทธิ์จากรายการด้านซ้าย</span>
                </div>
              )}
            </div>

            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>
                <Icon name="shield" /> เงื่อนไขที่ควรรู้
              </h2>
              <ul className={styles.railList}>
                <li>ราคา โควตา และสถานะ SOLD_OUT/ENDED มาจาก Server Clock และ Atomic Reservation</li>
                <li>รองรับ 409 Conflict / Sold Out เมื่อโควตาหมดระหว่างกดซื้อ</li>
                <li>เมื่อพร้อมชำระเงิน ดำเนินการต่อที่ <Link href="/checkout">/checkout</Link> และ <Link href="/checkout/slip-upload">/checkout/slip-upload</Link> (ตรวจสลิปตามเงื่อนไขระบบ รวม HR-06 เมื่อมีการตรวจยอด)</li>
                <li>คง Attribution (enroller / campaign) จาก /resolve โดยไม่กระทบ binary_placements</li>
              </ul>
            </div>

            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>
                <Icon name="arrow" /> ทางลัดที่เกี่ยวข้อง
              </h2>
              <div className={styles.railLinks}>
                <Link href="/campaigns" className={styles.railLink}>แคมเปญ <span>โปรโมชัน</span></Link>
                <Link href="/storefront" className={styles.railLink}>หน้าร้านค้า <span>สินค้าทั้งหมด</span></Link>
                <Link href="/group-buy/flash-sale" className={styles.railLink}>Group Buying <span>ดีลรวมกลุ่ม</span></Link>
                <Link href="/support" className={styles.railLink}>ขอความช่วยเหลือ <span>Support</span></Link>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <nav className={styles.mobileBar} aria-label="เมนูลัด Flash Sale">
        <Link href="/storefront" className={styles.mobileBarLink}>
          <Icon name="home" />
          <span>ร้านค้า</span>
        </Link>
        <Link href="/flash-sale" className={`${styles.mobileBarLink} ${styles.mobileBarLinkActive}`} aria-current="page">
          <Icon name="flash" />
          <span>Flash Sale</span>
        </Link>
        <Link href="/share" className={styles.mobileBarLink}>
          <Icon name="share" />
          <span>แชร์</span>
        </Link>
        <Link href="/cart" className={styles.mobileBarLink}>
          <Icon name="cart" />
          <span>ตะกร้า</span>
        </Link>
      </nav>
    </div>
  );
}

export function FlashSaleHub(props: Props) {
  return (
    <Suspense
      fallback={
        <div className={styles.page} data-state="LIFF_INIT">
          <main id="flash-sale-main" className={styles.main}>
            <div className={styles.stateCard} aria-busy="true">
              <div className={styles.loadingRow}>
                <span className={styles.spinner} aria-hidden="true" />
                <span>กำลังโหลด Flash Sale…</span>
              </div>
            </div>
          </main>
        </div>
      }
    >
      <FlashSaleInner {...props} />
    </Suspense>
  );
}

export default FlashSaleHub;
