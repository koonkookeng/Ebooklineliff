// SSOT Phase 166 — Sovereign Apex Storefront (discovery / commerce hub).
// Real wiring: storefront feed API + cartStore (add/count). No fake data.
'use client';

import React, { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { discountPercent, effectivePrice } from '@repo/shared';
import type { ProductCard, StorefrontFeed } from '@repo/shared';
import { fetchStorefrontFeed } from '../../lib/storefront';
import { cartStore } from '../../stores/useCartStore';
import { useCapability } from '../../platform/application/use-capability';
import styles from './storefront.module.css';

export type StorefrontUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface Props {
  tenantId?: string;
}

const EMPTY_FEED: StorefrontFeed = {
  banners: [],
  categories: [],
  featuredProducts: [],
  bestsellerProducts: [],
  newReleases: [],
  sections: [],
};

const QUICK_LINKS = [
  { href: '/catalog?productTypes=PHYSICAL_BOOK', label: 'หนังสือเล่ม', icon: 'book' },
  { href: '/catalog?productTypes=EBOOK', label: 'E-Book', icon: 'ebook' },
  { href: '/catalog?productTypes=ELEARNING_COURSE', label: 'คอร์สเรียน', icon: 'course' },
  { href: '/catalog?productTypes=HYBRID_BUNDLE', label: 'แพ็กเกจสุดคุ้ม', icon: 'bundle' },
] as const;

function formatBaht(value: number): string {
  return `฿${value.toLocaleString('th-TH')}`;
}

function productTypeLabel(type: string): string {
  const map: Record<string, string> = {
    PHYSICAL_BOOK: 'หนังสือ',
    EBOOK: 'E-Book',
    ELEARNING_COURSE: 'คอร์ส',
    HYBRID_BUNDLE: 'แพ็กเกจ',
    DIGITAL: 'ดิจิทัล',
  };
  return map[type] ?? type;
}

function Icon({ name }: { name: string }) {
  const common = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (name) {
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
    case 'cart':
      return <svg {...common}><path d="M6 7V5a2 2 0 1 1 4 0v2" /><path d="M3 7h14l-1 13H4L3 7Z" /><path d="M14 7V5a2 2 0 1 0-4 0" /></svg>;
    case 'wallet':
      return <svg {...common}><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13v14h-13A2.5 2.5 0 0 1 3 16.5v-9Z" /><path d="M16 12h4v4h-4a2 2 0 1 1 0-4Z" /></svg>;
    case 'back':
      return <svg {...common}><path d="m15 18-6-6 6-6" /></svg>;
    case 'book':
      return <svg {...common}><path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5Z" /><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H18" /></svg>;
    case 'ebook':
      return <svg {...common}><rect x="7" y="3.5" width="10" height="17" rx="2" /><path d="M10 7h4" /></svg>;
    case 'course':
      return <svg {...common}><path d="m3 8 9-4 9 4-9 4-9-4Z" /><path d="M7 10v4c0 1.7 2.2 3 5 3s5-1.3 5-3v-4" /></svg>;
    case 'bundle':
      return <svg {...common}><path d="M12 3v18" /><path d="M3 7.5h18" /><rect x="3" y="5" width="18" height="14" rx="2" /></svg>;
    case 'arrow':
      return <svg {...common}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
    case 'share':
      return <svg {...common}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 11 7.6-4.9M8.2 13l7.6 4.9" /></svg>;
    case 'eye':
      return <svg {...common}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.7" /></svg>;
    case 'spark':
      return <svg {...common}><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" /></svg>;
    case 'shield':
      return <svg {...common}><path d="M12 3 20 6v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V6l8-3Z" /><path d="m9 12 2 2 4-5" /></svg>;
    case 'bolt':
      return <svg {...common}><path d="M13 2 4 14h7l-1 8 10-12h-7l0 0Z" /></svg>;
    case 'home':
      return <svg {...common}><path d="m3 10.5 9-7 9 7" /><path d="M5 9.5V21h14V9.5" /></svg>;
    case 'error':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /><path d="M9 9l6 6" /></svg>;
    case 'ready':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /><path d="M12 8v8" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

function ProductCardView({
  product,
  onAdd,
  busy,
}: {
  product: ProductCard;
  onAdd: (id: string) => void;
  busy: boolean;
}) {
  const off = discountPercent(product);
  const price = effectivePrice(product);
  return (
    <article className={styles.productCard} aria-label={product.title}>
      <Link href={`/pdp/${product.slug}`} className={styles.productMedia} aria-label={`ดูรายละเอียด ${product.title}`}>
        <img
          src={product.coverImageUrl}
          alt={product.title}
          loading="lazy"
          className={styles.productImg}
        />
        <div className={styles.productBadgeRow}>
          <span className={styles.badgeType}>{productTypeLabel(product.productType)}</span>
          {off > 0 ? <span className={styles.badgeOff}>-{off}%</span> : null}
        </div>
      </Link>
      <div className={styles.productBody}>
        <Link href={`/pdp/${product.slug}`} className={styles.productTitleLink}>
          <h3 className={styles.productTitle}>{product.title}</h3>
        </Link>
        <p className={styles.productMeta}>จัดส่งและสิทธิ์เข้าถึงตามเงื่อนไขสินค้า</p>
        <div className={styles.priceRow}>
          <span className={styles.price}>{formatBaht(price)}</span>
          {product.discountPrice !== null && product.discountPrice < product.price ? (
            <span className={styles.priceOld}>{formatBaht(product.price)}</span>
          ) : null}
        </div>
        <div className={styles.cardActions}>
          <button
            type="button"
            className={styles.addCartBtn}
            onClick={() => onAdd(product.id)}
            disabled={busy}
            aria-label={`เพิ่ม ${product.title} ลงตะกร้า`}
          >
            {busy ? 'กำลังเพิ่ม...' : 'เพิ่มลงตะกร้า'}
          </button>
          <Link href={`/preview/${product.id}`} className={styles.miniAction} aria-label={`ดูตัวอย่าง ${product.title}`}>
            <Icon name="eye" />
          </Link>
          <Link href="/share" className={styles.miniAction} aria-label={`แชร์ ${product.title}`}>
            <Icon name="share" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function StorefrontHomeInner({ tenantId: tenantProp }: Props) {
  const params = useSearchParams();
  const tenantId = tenantProp ?? params.get('tenant') ?? 'default';
  const platform = useCapability('platform');
  const [feed, setFeed] = useState<StorefrontFeed>(EMPTY_FEED);
  const [uiState, setUiState] = useState<StorefrontUiState>('LIFF_INIT');
  const [addingId, setAddingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  const load = useCallback(async () => {
    setUiState('LOADING');
    setNotice(null);
    try {
      const data = await fetchStorefrontFeed(tenantId);
      setFeed(data);
      setUiState('SUCCESS');
    } catch {
      setUiState('ERROR');
    }
  }, [tenantId]);

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = useCallback(async (productId: string) => {
    setAddingId(productId);
    setNotice(null);
    try {
      await cartStore.add(productId, 1);
      setNotice('เพิ่มสินค้าลงตะกร้าแล้ว');
    } catch {
      setNotice('ไม่สามารถเพิ่มลงตะกร้าได้ในขณะนี้');
    } finally {
      setAddingId(null);
    }
  }, []);

  const products =
    feed.newReleases.length > 0
      ? feed.newReleases
      : feed.featuredProducts.length > 0
        ? feed.featuredProducts
        : feed.bestsellerProducts;

  const showProducts = products.slice(0, 12);

  return (
    <div className={styles.page} data-state={uiState}>
      <a className={styles.skipLink} href="#storefront-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="กลับหน้า Hub">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9"/></svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Storefront / Discovery</small>
          </span>
        </Link>
        <div className={styles.topActions}>
          <Link href="/search" className={styles.iconLink} aria-label="ค้นหาสินค้า">
            <Icon name="search" />
            <span className={styles.iconLinkLabel}>ค้นหา</span>
          </Link>
          <Link href="/wallet" className={styles.iconLink} aria-label="กระเป๋าเงิน">
            <Icon name="wallet" />
            <span className={styles.iconLinkLabel}>Wallet</span>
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
          <span className={styles.utilityPill}>
            Shell: <strong>{platform === 'LINE_LIFF' ? 'LINE Mini App' : 'Web Portal'}</strong>
          </span>
          <span className={styles.utilityPill}>Locale: <strong>TH</strong></span>
          <span className={styles.utilityPill}>Currency: <strong>THB</strong></span>
          <span className={styles.utilityPill}>Tenant: <strong>{tenantId}</strong></span>
        </div>
        <div className={styles.utilityMeta}>
          <span>ราคาและสต็อกจากระบบจริง (SSOT)</span>
        </div>
      </div>

      <main id="storefront-main" className={styles.main} tabIndex={-1}>
        <div className={styles.layout}>
          <div className={styles.contentCol}>
            <section className={styles.hero} aria-labelledby="storefront-title">
              <p className={styles.heroEyebrow}>
                <Icon name="spark" />
                SOVEREIGN COMMERCE HUB
              </p>
              <h1 id="storefront-title" className={styles.heroTitle}>หน้าร้านค้าหลักสำหรับทุกเส้นทางการเติบโต</h1>
              <p className={styles.heroLead}>
                ค้นพบหนังสือ คอร์สเรียน แพ็กเกจดิจิทัล และดีลพิเศษในพื้นที่เดียว
                พร้อมข้อมูลราคา โปรโมชั่น และสิทธิ์การเข้าถึงที่อ้างอิงจากระบบจริงของแพลตฟอร์ม
              </p>
              <div className={styles.heroActions}>
                <Link href="/catalog" className={styles.primaryBtn}>สำรวจแคตตาล็อก</Link>
                <Link href="/flash-sale" className={styles.secondaryBtn}>ดู Flash Sale</Link>
                <Link href="/recommendations" className={styles.ghostBtn}>สินค้าแนะนำ</Link>
              </div>
            </section>

            <Link href="/search" className={styles.searchPill} aria-label="ไปหน้าค้นหาสินค้า">
              <Icon name="search" />
              <span>ค้นหาสินค้า คอร์ส หรือผู้สร้าง...</span>
              <kbd>/search</kbd>
            </Link>

            <section aria-labelledby="campaigns-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Campaigns &amp; Moments</p>
                  <h2 id="campaigns-title" className={styles.sectionTitle}>แคมเปญและดีลที่น่าจับตามอง</h2>
                  <p className={styles.sectionLead}>เข้าถึงแคมเปญหลักและแฟลชเซลได้ทันที โดยไม่หลุดจากประสบการณ์ร้านค้า</p>
                </div>
              </div>
              <div className={styles.strip} aria-label="รายการแคมเปญ">
                <Link href="/campaigns" className={styles.stripCard} data-tone="gold">
                  <span className={styles.stripTag}>CAMPAIGN</span>
                  <div>
                    <p className={styles.stripTitle}>แคมเปญพิเศษจากร้านค้า</p>
                    <p className={styles.stripMeta}>รวมข้อเสนอและสิทธิพิเศษตามช่วงเวลาที่กำลังเปิดอยู่</p>
                  </div>
                </Link>
                <Link href="/flash-sale" className={styles.stripCard} data-tone="emerald">
                  <span className={styles.stripTag}>FLASH SALE</span>
                  <div>
                    <p className={styles.stripTitle}>ดีลจำกัดเวลาที่ไม่ควรพลาด</p>
                    <p className={styles.stripMeta}>ตรวจสอบราคาและจำนวนจากระบบจริงก่อนชำระเงิน</p>
                  </div>
                </Link>
                <Link href="/share" className={styles.stripCard}>
                  <span className={styles.stripTag}>SHARE</span>
                  <div>
                    <p className={styles.stripTitle}>แชร์ลิงก์และพาต่อการค้นพบ</p>
                    <p className={styles.stripMeta}>ส่งต่อสินค้าให้เพื่อนหรือชุมชนด้วยลิงก์ที่ถูกต้อง</p>
                  </div>
                </Link>
              </div>
            </section>

            <section aria-labelledby="category-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Quick Discovery</p>
                  <h2 id="category-title" className={styles.sectionTitle}>เลือกหมวดที่ใช่สำหรับคุณ</h2>
                </div>
                <Link href="/catalog" className={styles.sectionLink}>ดูทั้งหมด <Icon name="arrow" /></Link>
              </div>
              <div className={styles.pills} aria-label="หมวดหมู่ด่วน">
                {QUICK_LINKS.map((q) => (
                  <Link key={q.href} href={q.href} className={styles.pill}>
                    <span className={styles.pillIcon}><Icon name={q.icon} /></span>
                    {q.label}
                  </Link>
                ))}
              </div>
            </section>

            <section aria-labelledby="products-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Storefront Feed</p>
                  <h2 id="products-title" className={styles.sectionTitle}>สินค้าแนะนำสำหรับคุณ</h2>
                  <p className={styles.sectionLead}>
                    ฟีดสินค้าจากระบบจริง พร้อมทางลัดไปหน้ารายละเอียด ตัวอย่าง และตะกร้า
                  </p>
                </div>
                <Link href="/catalog" className={styles.sectionLink}>เปิดแคตตาล็อก <Icon name="arrow" /></Link>
              </div>

              {notice ? <p role="status" aria-live="polite" className={styles.railText}>{notice}</p> : null}

              {uiState === 'LIFF_INIT' ? (
                <div className={styles.stateCard} role="status" aria-live="polite">
                  <div className={styles.stateIcon} data-tone="gold"><Icon name="spark" /></div>
                  <h3 className={styles.stateTitle}>กำลังเตรียมหน้าร้าน...</h3>
                  <p className={styles.stateText}>ระบบกำลังเริ่มต้นบริบท LIFF และเตรียมข้อมูลสำหรับการแสดงผลอย่างปลอดภัย</p>
                  <div className={styles.loadingBarWrap} aria-hidden="true"><div className={styles.loadingBar} /></div>
                </div>
              ) : null}

              {uiState === 'IDLE' ? (
                <div className={styles.stateCard}>
                  <div className={styles.stateIcon}><Icon name="ready" /></div>
                  <h3 className={styles.stateTitle}>หน้าร้านพร้อมโหลดข้อมูล</h3>
                  <p className={styles.stateText}>กดโหลดเพื่อดึงสินค้าและแคมเปญล่าสุดจากระบบ</p>
                  <div className={styles.stateActions}>
                    <button type="button" className={styles.primaryBtn} onClick={() => void load()}>โหลดหน้าร้าน</button>
                    <Link href="/catalog" className={styles.ghostBtn}>ไปที่แคตตาล็อก</Link>
                  </div>
                </div>
              ) : null}

              {uiState === 'LOADING' ? (
                <div className={styles.skeletonGrid} aria-label="กำลังโหลดสินค้า" aria-busy="true">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div className={styles.skeletonCard} key={i}>
                      <div className={styles.skeletonMedia} />
                      <div className={styles.skeletonBody}>
                        <div className={styles.skeletonLine} />
                        <div className={styles.skeletonLine} />
                        <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {uiState === 'ERROR' ? (
                <div className={styles.stateCard} role="alert">
                  <div className={styles.stateIcon} data-tone="error"><Icon name="error" /></div>
                  <h3 className={styles.stateTitle}>โหลดหน้าร้านไม่สำเร็จ</h3>
                  <p className={styles.stateText}>ไม่สามารถดึงข้อมูลสินค้าได้ในขณะนี้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่อีกครั้ง</p>
                  <div className={styles.stateActions}>
                    <button type="button" className={styles.primaryBtn} onClick={() => void load()}>ลองใหม่</button>
                    <Link href="/catalog" className={styles.ghostBtn}>ไปที่แคตตาล็อก</Link>
                  </div>
                </div>
              ) : null}

              {uiState === 'SUCCESS' && showProducts.length === 0 ? (
                <div className={styles.stateCard}>
                  <div className={styles.stateIcon} data-tone="gold"><Icon name="book" /></div>
                  <h3 className={styles.stateTitle}>ยังไม่มีสินค้าแนะนำในขณะนี้</h3>
                  <p className={styles.stateText}>คุณยังสามารถเลือกดูสินค้าทั้งหมดจากแคตตาล็อก หรือสำรวจหมวดที่สนใจได้ทันที</p>
                  <div className={styles.stateActions}>
                    <Link href="/catalog" className={styles.primaryBtn}>เปิดแคตตาล็อก</Link>
                    <Link href="/recommendations" className={styles.ghostBtn}>ดูสินค้าแนะนำ</Link>
                  </div>
                </div>
              ) : null}

              {uiState === 'SUCCESS' && showProducts.length > 0 ? (
                <div className={styles.productGrid}>
                  {showProducts.map((p) => (
                    <ProductCardView
                      key={p.id}
                      product={p}
                      onAdd={(id) => void handleAdd(id)}
                      busy={addingId === p.id}
                    />
                  ))}
                </div>
              ) : null}
            </section>

            <section aria-labelledby="trust-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Trust &amp; Clarity</p>
                  <h2 id="trust-title" className={styles.sectionTitle}>ซื้อและเรียนอย่างมั่นใจ</h2>
                </div>
              </div>
              <div className={styles.trustRow}>
                <div className={styles.trustItem}>
                  <Icon name="shield" />
                  <div>
                    <strong>ข้อมูลจากระบบจริง</strong>
                    <span>ราคา สถานะสินค้า และสิทธิ์การเข้าถึงอ้างอิงจาก API และกติกาของแพลตฟอร์ม</span>
                  </div>
                </div>
                <div className={styles.trustItem}>
                  <Icon name="bolt" />
                  <div>
                    <strong>พร้อมต่อยอดไป Checkout</strong>
                    <span>เพิ่มลงตะกร้าได้ทันที และไปต่อที่หน้าตะกร้าหรือแคตตาล็อกโดยไม่หลุด flow</span>
                  </div>
                </div>
                <div className={styles.trustItem}>
                  <Icon name="spark" />
                  <div>
                    <strong>ออกแบบสำหรับ Web และ LINE</strong>
                    <span>รองรับ safe-area, เป้าสัมผัส 44px และเลย์เอาต์ที่ปรับตามอุปกรณ์</span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <aside className={styles.rail} aria-label="การค้นพบเพิ่มเติม">
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>สำรวจเพิ่มเติม</h2>
              <p className={styles.railText}>ทางลัดไปหน้าที่เกี่ยวข้องกับการค้นหาและการตัดสินใจซื้อ</p>
              <ul className={styles.railList}>
                <li><Link href="/recommendations" className={styles.railLink}>สินค้าแนะนำสำหรับคุณ <span>→</span></Link></li>
                <li><Link href="/campaigns" className={styles.railLink}>แคมเปญทั้งหมด <span>→</span></Link></li>
                <li><Link href="/flash-sale" className={styles.railLink}>Flash Sale <span>→</span></Link></li>
                <li><Link href="/share" className={styles.railLink}>แชร์สินค้า/ลิงก์สร้างรายได้ <span>→</span></Link></li>
                <li><Link href="/catalog" className={styles.railLink}>แคตตาล็อกทั้งหมด <span>→</span></Link></li>
              </ul>
              <p className={styles.railText} style={{ marginTop: 10 }}>
                ห้องรวมกลุ่ม (Group Buy) จะปรากฏจากหน้าสินค้าที่เข้าร่วมแคมเปญ
              </p>
            </div>
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>สถานะหน้าร้าน</h2>
              <p className={styles.railText}>
                State: <strong className={styles.statusValue}>{uiState}</strong>
                <br />
                รายการที่แสดง: <strong className={styles.statusValueText}>{showProducts.length}</strong>
                <br />
                ตะกร้า: <strong className={styles.statusValueGold}>{cartCount}</strong> รายการ
              </p>
              <div className={styles.stateActions}>
                <button type="button" className={styles.ghostBtn} onClick={() => void load()}>
                  รีเฟรชฟีด
                </button>
              </div>
            </div>
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>เส้นทางด่วน</h2>
              <p className={styles.railText}>ไปต่อยังขั้นตอนสำคัญของลูกค้าได้จากที่นี่</p>
              <ul className={styles.railList}>
                <li><Link href="/cart" className={styles.railLink}>ตะกร้าสินค้า <span>→</span></Link></li>
                <li><Link href="/wallet" className={styles.railLink}>กระเป๋าเงิน <span>→</span></Link></li>
                <li><Link href="/search" className={styles.railLink}>ค้นหาสินค้า <span>→</span></Link></li>
              </ul>
            </div>
          </aside>
        </div>
      </main>

      <StorefrontMobileBar cartCount={cartCount} />
    </div>
  );
}

function StorefrontMobileBar({ cartCount }: { cartCount: number }) {
  const platform = useCapability('platform');
  if (platform === 'LINE_LIFF') return null;
  return (
    <nav className={styles.mobileBar} aria-label="เมนูนำทางหน้าร้าน">
      <Link href="/storefront" className={styles.mobileBarItem} data-active="true" aria-current="page">
        <Icon name="home" />
        <span>หน้าร้าน</span>
      </Link>
      <Link href="/search" className={styles.mobileBarItem}>
        <Icon name="search" />
        <span>ค้นหา</span>
      </Link>
      <Link href="/share" className={styles.mobileBarItem}>
        <Icon name="share" />
        <span>แชร์</span>
      </Link>
      <Link href="/cart" className={styles.mobileBarItem} aria-label={`ตะกร้า ${cartCount} รายการ`}>
        <Icon name="cart" />
        <span>ตะกร้า</span>
        {cartCount > 0 ? <span className={styles.mobileBarBadge} aria-hidden="true">{cartCount}</span> : null}
      </Link>
    </nav>
  );
}

export function StorefrontHome(props: Props) {
  return (
    <Suspense fallback={<div className={styles.page} data-state="LIFF_INIT"><div className={styles.main}><div className={styles.stateCard}><p className={styles.stateTitle}>กำลังเตรียมหน้าร้าน...</p><p className={styles.stateText}>กำลังโหลดบริบทการใช้งาน</p></div></div></div>}>
      <StorefrontHomeInner {...props} />
    </Suspense>
  );
}

export default StorefrontHome;
