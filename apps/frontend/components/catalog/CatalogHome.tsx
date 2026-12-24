'use client';

import React, { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { SearchCard } from '../../lib/product-search';
import { fetchCatalogSearch, type FacetCount } from '../../lib/product-search';
import { FacetedFilterDrawer, type CatalogFilter } from './faceted-filter-drawer';
import { PredictiveSearchBar } from '../search/predictive-search-bar';
import { EmptyState, ErrorState, Input, Skeleton } from '../ui';
import { cartStore } from '../../stores/useCartStore';
import { useCapability } from '../../platform/application/use-capability';
import styles from './catalog.module.css';

export type CatalogUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const DEFAULT_FILTER: CatalogFilter = { productTypes: [], sortBy: 'RELEVANCE', inStockOnly: false };

function formatBaht(value: number): string {
  return `฿${value.toLocaleString('th-TH')}`;
}

function productTypeLabel(type: string): string {
  const map: Record<string, string> = {
    PHYSICAL_BOOK: 'หนังสือ',
    EBOOK: 'E-Book',
    ELEARNING_COURSE: 'คอร์ส',
    LIVE_CLASS: 'คลาสสด',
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
    case 'filter':
      return <svg {...common}><path d="M4 6h16M7 12h10M10 18h4" /></svg>;
    case 'grid':
      return <svg {...common}><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></svg>;
    case 'list':
      return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case 'error':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /><path d="M9 9l6 6" /></svg>;
    case 'ready':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /><path d="M12 8v8" /></svg>;
    case 'home':
      return <svg {...common}><path d="m3 10.5 9-7 9 7" /><path d="M5 9.5V21h14V9.5" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

function CatalogCard({ item, onAdd, busy }: { item: SearchCard; onAdd: (id: string) => void; busy: boolean }) {
  return (
    <article className={styles.productCard} aria-label={item.title}>
      <Link href={`/pdp/${item.slug}`} className={styles.productMedia} aria-label={`ดูรายละเอียด ${item.title}`}>
        <img
          src={item.coverImageUrl}
          alt={item.title}
          loading="lazy"
          className={styles.productImg}
        />
        <div className={styles.productBadgeRow}>
          <span className={styles.badgeType}>{productTypeLabel(item.productType)}</span>
          {item.discountPrice !== null && item.discountPrice < item.price ? (
            <span className={styles.badgeOff}>
              -{Math.round(((item.price - item.discountPrice) / item.price) * 100)}%
            </span>
          ) : null}
        </div>
      </Link>
      <div className={styles.productBody}>
        <Link href={`/pdp/${item.slug}`} className={styles.productTitleLink}>
          <h3 className={styles.productTitle}>{item.title}</h3>
        </Link>
        <p className={styles.productMeta}>
          {item.isAvailable ? 'พร้อมขาย' : 'สินค้าหมด'} · คะแนน {item.ratingAverage.toFixed(1)} ({item.reviewCount})
        </p>
        <div className={styles.priceRow}>
          <span className={styles.price}>{formatBaht(item.discountPrice ?? item.price)}</span>
          {item.discountPrice !== null && item.discountPrice < item.price ? (
            <span className={styles.priceOld}>{formatBaht(item.price)}</span>
          ) : null}
        </div>
        <div className={styles.cardActions}>
          <button type="button" className={styles.addCartBtn} onClick={() => onAdd(item.id)} disabled={busy || !item.isAvailable} aria-label={`เพิ่ม ${item.title} ลงตะกร้า`}>
            {busy ? 'กำลังเพิ่ม...' : 'เพิ่มลงตะกร้า'}
          </button>
          <Link href={`/pdp/${item.slug}`} className={styles.miniAction} aria-label={`ดูรายละเอียด ${item.title}`}>
            <Icon name="arrow" />
          </Link>
          <Link href={`/preview/${item.id}`} className={styles.miniAction} aria-label={`ดูตัวอย่าง ${item.title}`}>
            <Icon name="eye" />
          </Link>
          <Link href={`/share?productId=${encodeURIComponent(item.id)}`} className={styles.miniAction} aria-label={`แชร์ ${item.title}`}>
            <Icon name="share" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function CatalogHomeInner() {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? 'default';
  const [ui, setUi] = useState<CatalogUiState>('LIFF_INIT');
  const [filter, setFilter] = useState<CatalogFilter>(DEFAULT_FILTER);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SearchCard[]>([]);
  const [facets, setFacets] = useState<FacetCount[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [addingId, setAddingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  const run = useCallback(async (q: string, f: CatalogFilter) => {
    setUi('LOADING');
    try {
      const res = await fetchCatalogSearch({
        query: q || undefined,
        productTypes: f.productTypes,
        minPrice: f.minPrice,
        maxPrice: f.maxPrice,
        ratingMin: f.ratingMin,
        sortBy: f.sortBy,
        inStockOnly: f.inStockOnly,
        page: 1,
        limit: 12,
      });
      setItems(res.items);
      setFacets(res.facets);
      setUi('SUCCESS');
    } catch {
      setItems([]);
      setUi('ERROR');
    }
  }, []);

  useEffect(() => {
    setUi('IDLE');
  }, []);

  useEffect(() => {
    if (ui === 'LIFF_INIT') return;
    void run(query, filter);
  }, [ui === 'IDLE', query, filter.productTypes.join(','), filter.sortBy, filter.minPrice, filter.maxPrice, filter.ratingMin, filter.inStockOnly]);

  const handleSearch = useCallback((value: string) => {
    setQuery(value);
  }, []);

  const handleClearFilters = useCallback(() => {
    setFilter(DEFAULT_FILTER);
    setQuery('');
    void run('', DEFAULT_FILTER);
  }, [run]);

  const handleAddToCart = useCallback(async (productId: string) => {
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

  return (
    <div className={styles.page} data-state={ui}>
      <a className={styles.skipLink} href="#catalog-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="กลับหน้า Hub">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9"/></svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Catalog / Discovery</small>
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
          <span className={styles.utilityPill}>Shell: <strong>Web / LINE LIFF</strong></span>
          <span className={styles.utilityPill}>Locale: <strong>TH</strong></span>
          <span className={styles.utilityPill}>Currency: <strong>THB</strong></span>
          <span className={styles.utilityPill}>Tenant: <strong>{tenantId}</strong></span>
        </div>
        <div className={styles.utilityMeta}>
          <span>ราคา สต็อก ตัวกรอง และสถานะการขายจากระบบจริง (SSOT) · ซ่อนรายการที่ถูกระงับทันที</span>
        </div>
      </div>

      <main id="catalog-main" className={styles.main} tabIndex={-1}>
        <div className={styles.layout}>
          <aside className={styles.filterRail} aria-label="ตัวกรองสินค้า">
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>ตัวกรอง</h2>
              <p className={styles.railText}>กรองตามประเภท ราคา คะแนน และสต็อกจากระบบจริง</p>
              <div className={styles.filterList}>
                <p className={styles.filterLabel}>ประเภทสินค้า</p>
                <div className={styles.filterChips}>
                  {['PHYSICAL_BOOK', 'EBOOK', 'ELEARNING_COURSE', 'HYBRID_BUNDLE'].map((t) => {
                    const active = filter.productTypes.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={active}
                        className={active ? styles.filterChipActive : styles.filterChip}
                        onClick={() => {
                          const has = filter.productTypes.includes(t);
                          setFilter({
                            ...filter,
                            productTypes: has
                              ? filter.productTypes.filter((x) => x !== t)
                              : [...filter.productTypes, t],
                          });
                        }}
                      >
                        {productTypeLabel(t)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className={styles.filterList}>
                <p className={styles.filterLabel}>เรียงตาม</p>
                <select
                  value={filter.sortBy}
                  onChange={(e) => setFilter({ ...filter, sortBy: e.target.value })}
                  className={styles.select}
                  aria-label="เรียงลำดับสินค้า"
                >
                  <option value="RELEVANCE">เกี่ยวข้องที่สุด</option>
                  <option value="NEWEST">ใหม่ล่าสุด</option>
                  <option value="PRICE_ASC">ราคาต่ำ → สูง</option>
                  <option value="PRICE_DESC">ราคาสูง → ต่ำ</option>
                  <option value="RATING">คะแนนสูงสุด</option>
                  <option value="POPULARITY">ยอดนิยม</option>
                </select>
              </div>
              <div className={styles.filterList}>
                <label className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={filter.inStockOnly}
                    onChange={(e) => setFilter({ ...filter, inStockOnly: e.target.checked })}
                  />
                  เฉพาะสินค้าพร้อมขาย
                </label>
              </div>
              <div className={styles.filterList}>
                <p className={styles.filterLabel}>เงื่อนไขซื้อขาย</p>
                <p className={styles.railText}>ใบกำกับภาษี/WHT และเงื่อนไขแคมเปญแสดงตามข้อมูลสินค้าจากระบบจริงที่หน้า PDP/Checkout</p>
              </div>
              <div className={styles.filterActions}>
                <button type="button" className={styles.ghostBtn} onClick={() => setDrawer(true)}>
                  ตัวกรองละเอียด
                </button>
                <button type="button" className={styles.secondaryBtn} onClick={handleClearFilters}>
                  ล้างตัวกรอง
                </button>
              </div>
            </div>
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>สถานะแคตตาล็อก</h2>
              <p className={styles.railText}>
                State: <strong className={styles.statusValue}>{ui}</strong>
                <br />
                รายการที่พบ: <strong className={styles.statusValueText}>{items.length}</strong>
                <br />
                ตัวกรองที่เลือก: <strong className={styles.statusValueGold}>{filter.productTypes.length}</strong>
              </p>
            </div>
          </aside>

          <div className={styles.contentCol}>
            <section className={styles.hero} aria-labelledby="catalog-title">
              <p className={styles.heroEyebrow}>
                <Icon name="spark" />
                SOVEREIGN CATALOG WORKBENCH
              </p>
              <h1 id="catalog-title" className={styles.heroTitle}>แคตตาล็อกสินค้าและบริการ</h1>
              <p className={styles.heroLead}>
                ค้นพบหนังสือ คอร์สเรียน แพ็กเกจ และสินค้าทั้งหมดในที่เดียว
                พร้อมตัวกรอง ราคา และสต็อกจากระบบจริงของแพลตฟอร์ม
              </p>
              <div className={styles.heroActions}>
                <button type="button" className={styles.primaryBtn} onClick={() => setDrawer(true)}>
                  เปิดตัวกรอง
                </button>
                <Link href="/search" className={styles.secondaryBtn}>ไปหน้าค้นหา</Link>
                <Link href="/storefront" className={styles.ghostBtn}>หน้าร้าน</Link>
              </div>
            </section>

            <div className={styles.searchRow}>
              <PredictiveSearchBar liffReady initialQuery="" />
            </div>

            <section aria-labelledby="search-section-title" className={styles.searchSection}>
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Search &amp; Filter</p>
                  <h2 id="search-section-title" className={styles.sectionTitle}>ค้นหาในแค็ตตาล็อก</h2>
                  <p className={styles.sectionLead}>พิมพ์คำค้นหา หรือใช้ช่องด้านล่างเพื่อกรองผลลัพธ์</p>
                </div>
                <div className={styles.toolbar}>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => setDrawer(true)}
                    aria-label="เปิดตัวกรอง"
                  >
                    <Icon name="filter" />
                  </button>
                  <button
                    type="button"
                    className={view === 'grid' ? styles.viewBtnActive : styles.viewBtn}
                    onClick={() => setView('grid')}
                    aria-label="มุมมองแบบกริด"
                    aria-pressed={view === 'grid'}
                  >
                    <Icon name="grid" />
                  </button>
                  <button
                    type="button"
                    className={view === 'list' ? styles.viewBtnActive : styles.viewBtn}
                    onClick={() => setView('list')}
                    aria-label="มุมมองแบบรายการ"
                    aria-pressed={view === 'list'}
                  >
                    <Icon name="list" />
                  </button>
                </div>
              </div>

              <Input
                className={styles.searchInput}
                aria-label="ค้นหาในแค็ตตาล็อก"
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="ค้นหาหนังสือ คอร์ส และสินค้า..."
              />
            </section>

            <div className={styles.resultsBar} aria-live="polite">
              <span>
                พบ <strong className={styles.resultsCount}>{items.length}</strong> รายการ
                {filter.productTypes.length > 0 ? ` · ตัวกรอง ${filter.productTypes.length} หมวด` : ''}
                {notice ? ` · ${notice}` : ''}
              </span>
              <button type="button" className={styles.clearBtn} onClick={handleClearFilters}>
                ล้างตัวกรอง
              </button>
            </div>

            {ui === 'LIFF_INIT' ? (
              <div className={styles.stateCard} role="status" aria-live="polite">
                <div className={styles.stateIcon} data-tone="gold"><Icon name="spark" /></div>
                <h3 className={styles.stateTitle}>กำลังเตรียมแค็ตตาล็อก...</h3>
                <p className={styles.stateText}>ระบบกำลังเริ่มต้นบริบท LIFF และเตรียมข้อมูลสำหรับการแสดงผลอย่างปลอดภัย</p>
                <div className={styles.loadingBarWrap} aria-hidden="true"><div className={styles.loadingBar} /></div>
              </div>
            ) : null}

            {ui === 'IDLE' ? (
              <div className={styles.stateCard}>
                <div className={styles.stateIcon}><Icon name="ready" /></div>
                <h3 className={styles.stateTitle}>แค็ตตาล็อกพร้อมโหลดข้อมูล</h3>
                <p className={styles.stateText}>กดโหลดเพื่อดึงสินค้าและตัวกรองล่าสุดจากระบบ</p>
                <div className={styles.stateActions}>
                  <button type="button" className={styles.primaryBtn} onClick={() => void run(query, filter)}>โหลดแค็ตตาล็อก</button>
                  <Link href="/storefront" className={styles.ghostBtn}>ไปหน้าร้าน</Link>
                </div>
              </div>
            ) : null}

            {ui === 'LOADING' ? (
              <div className={styles.skeletonGrid} aria-label="กำลังโหลดสินค้า" aria-busy="true">
                <Skeleton variant="card" count={8} />
              </div>
            ) : null}

            {ui === 'ERROR' ? (
              <div className={styles.stateCard} role="alert">
                <div className={styles.stateIcon} data-tone="error"><Icon name="error" /></div>
                <h3 className={styles.stateTitle}>โหลดแค็ตตาล็อกไม่สำเร็จ</h3>
                <p className={styles.stateText}>ไม่สามารถดึงข้อมูลสินค้าได้ในขณะนี้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่อีกครั้ง</p>
                <div className={styles.stateActions}>
                  <button type="button" className={styles.primaryBtn} onClick={() => void run(query, filter)}>ลองใหม่</button>
                  <Link href="/storefront" className={styles.ghostBtn}>ไปหน้าร้าน</Link>
                </div>
              </div>
            ) : null}

            {ui === 'SUCCESS' && items.length === 0 ? (
              <div className={styles.stateCard}>
                <div className={styles.stateIcon} data-tone="gold"><Icon name="search" /></div>
                <h3 className={styles.stateTitle}>ไม่พบสินค้าที่ตรงกับเงื่อนไข</h3>
                <p className={styles.stateText}>ลองล้างตัวกรองหรือค้นหาด้วยคำอื่น หรือดูทางลัดด้านล่าง</p>
                <div className={styles.stateActions}>
                  <button type="button" className={styles.primaryBtn} onClick={handleClearFilters}>ล้างตัวกรอง</button>
                  <Link href="/recommendations" className={styles.secondaryBtn}>สินค้าแนะนำ</Link>
                  <Link href="/flash-sale" className={styles.ghostBtn}>Flash Sale</Link>
                  <Link href="/support" className={styles.ghostBtn}>ช่วยเหลือ</Link>
                </div>
              </div>
            ) : null}

            {ui === 'SUCCESS' && items.length > 0 && view === 'grid' ? (
              <div className={styles.productGrid}>
                {items.map((it) => (
                  <CatalogCard key={it.id} item={it} onAdd={(id) => void handleAddToCart(id)} busy={addingId === it.id} />
                ))}
              </div>
            ) : null}

            {ui === 'SUCCESS' && items.length > 0 && view === 'list' ? (
              <div className={styles.productList}>
                {items.map((it) => (
                  <article key={it.id} className={styles.listCard} aria-label={it.title}>
                    <Link href={`/pdp/${it.slug}`} className={styles.listMedia}>
                      <img src={it.coverImageUrl} alt={it.title} loading="lazy" className={styles.listImg} />
                    </Link>
                    <div className={styles.listBody}>
                      <Link href={`/pdp/${it.slug}`} className={styles.productTitleLink}>
                        <h3 className={styles.productTitle}>{it.title}</h3>
                      </Link>
                      <p className={styles.productMeta}>
                        {productTypeLabel(it.productType)} · {it.isAvailable ? 'พร้อมขาย' : 'สินค้าหมด'}
                      </p>
                      <div className={styles.priceRow}>
                        <span className={styles.price}>{formatBaht(it.discountPrice ?? it.price)}</span>
                        {it.discountPrice !== null && it.discountPrice < it.price ? (
                          <span className={styles.priceOld}>{formatBaht(it.price)}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className={styles.listActions}>
                      <button type="button" className={styles.addCartBtn} onClick={() => void handleAddToCart(it.id)} disabled={addingId === it.id || !it.isAvailable}>
                        {addingId === it.id ? 'กำลังเพิ่ม...' : 'เพิ่มลงตะกร้า'}
                      </button>
                      <Link href={`/pdp/${it.slug}`} className={styles.miniAction} aria-label={`ดูรายละเอียด ${it.title}`}>
                        <Icon name="arrow" />
                      </Link>
                      <Link href={`/preview/${it.id}`} className={styles.miniAction} aria-label={`ดูตัวอย่าง ${it.title}`}>
                        <Icon name="eye" />
                      </Link>
                      <Link href={`/share?productId=${encodeURIComponent(it.id)}`} className={styles.miniAction} aria-label={`แชร์ ${it.title}`}>
                        <Icon name="share" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {ui === 'SUCCESS' && items.length > 0 ? (
              <nav className={styles.pagination} aria-label="การแบ่งหน้า">
                <button type="button" className={styles.pageBtn} disabled aria-disabled="true">ก่อนหน้า</button>
                <span className={styles.pageInfo}>หน้า 1 · แสดง {items.length} รายการ</span>
                <button type="button" className={styles.pageBtn} disabled aria-disabled="true">ถัดไป</button>
              </nav>
            ) : null}
          </div>
        </div>
      </main>

      <FacetedFilterDrawer
        open={drawer}
        filter={filter}
        facets={facets}
        onChange={setFilter}
        onClose={() => setDrawer(false)}
        onClear={() => setFilter(DEFAULT_FILTER)}
      />

      <StorefrontMobileBar cartCount={cartCount} />
    </div>
  );
}

function StorefrontMobileBar({ cartCount }: { cartCount: number }) {
  const platform = useCapability('platform');
  if (platform === 'LINE_LIFF') return null;
  return (
    <nav className={styles.mobileBar} aria-label="เมนูนำทางแคตตาล็อก">
      <Link href="/storefront" className={styles.mobileBarItem}>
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

export function CatalogHome(props: Record<string, never>) {
  return (
    <Suspense fallback={<div className={styles.page} data-state="LIFF_INIT"><div className={styles.main}><div className={styles.stateCard}><p className={styles.stateTitle}>กำลังเตรียมแค็ตตาล็อก...</p><p className={styles.stateText}>กำลังโหลดบริบทการใช้งาน</p></div></div></div>}>
      <CatalogHomeInner {...props} />
    </Suspense>
  );
}

export default CatalogHome;
