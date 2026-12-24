// SSOT Phase 166 — Sovereign Apex Search (discovery / faceted search).
// Real wiring: catalog search API + semantic search + cart store. No fake data.
'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useDebounce } from '../../hooks/use-debounce';
import { fetchCatalogSearch, type SearchCard, type FacetCount } from '../../lib/product-search';
import { cartStore } from '../../stores/useCartStore';
import { useCapability } from '../../platform/application/use-capability';
import { SemanticSearchInput } from './SemanticSearchInput';
import styles from './search.module.css';

export type SearchUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const PRODUCT_TYPES: Array<{ key: string; label: string }> = [
  { key: 'ALL', label: 'ทั้งหมด' },
  { key: 'EBOOK', label: 'E-Book' },
  { key: 'ELEARNING_COURSE', label: 'คอร์สเรียน' },
  { key: 'PHYSICAL_BOOK', label: 'หนังสือ' },
  { key: 'HYBRID_BUNDLE', label: 'แพ็กเกจ' },
  { key: 'LIVE_CLASS', label: 'Live/Session' },
];

const SORTS: Array<{ key: string; label: string }> = [
  { key: 'RELEVANCE', label: 'แนะนำ' },
  { key: 'POPULAR', label: 'ยอดนิยม' },
  { key: 'PRICE_ASC', label: 'ราคาต่ำ-สูง' },
  { key: 'PRICE_DESC', label: 'ราคาสูง-ต่ำ' },
  { key: 'NEWEST', label: 'ล่าสุด' },
];

const TRENDING_TERMS = ['E-Book', 'คอร์สเรียน', 'การตลาด', 'การเงิน', 'ภาษาอังกฤษ', 'AI'];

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
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (name) {
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
    case 'cart':
      return <svg {...common}><path d="M6 7V5a2 2 0 1 1 4 0v2" /><path d="M3 7h14l-1 13H4L3 7Z" /><path d="M14 7V5a2 2 0 1 0-4 0" /></svg>;
    case 'wallet':
      return <svg {...common}><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13v14h-13A2.5 2.5 0 0 1 3 16.5v-9Z" /><path d="M16 12h4v4h-4a2 2 0 1 1 0-4Z" /></svg>;
    case 'arrow':
      return <svg {...common}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
    case 'spark':
      return <svg {...common}><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" /></svg>;
    case 'shield':
      return <svg {...common}><path d="M12 3 20 6v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V6l8-3Z" /><path d="m9 12 2 2 4-5" /></svg>;
    case 'home':
      return <svg {...common}><path d="m3 10.5 9-7 9 7" /><path d="M5 9.5V21h14V9.5" /></svg>;
    case 'error':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'ready':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /><path d="M12 8v8" /></svg>;
    case 'eye':
      return <svg {...common}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.7" /></svg>;
    case 'share':
      return <svg {...common}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 11 7.6-4.9M8.2 13l7.6 4.9" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

function ProductCardView({ product, onAdd, busy }: { product: SearchCard; onAdd: (id: string) => void; busy: boolean }) {
  const price = product.discountPrice !== null && product.discountPrice < product.price ? product.discountPrice : product.price;
  const off = product.discountPrice !== null && product.discountPrice < product.price ? Math.round((1 - product.discountPrice / product.price) * 100) : 0;
  return (
    <article className={styles.productCard} aria-label={product.title}>
      <Link href={`/pdp/${product.slug}`} className={styles.productMedia} aria-label={`ดูรายละเอียด ${product.title}`}>
        <img src={product.coverImageUrl} alt={product.title} loading="lazy" className={styles.productImg} />
        <div className={styles.productBadgeRow}>
          <span className={styles.badgeType}>{productTypeLabel(product.productType)}</span>
          {off > 0 ? <span className={styles.badgeOff}>-{off}%</span> : null}
        </div>
      </Link>
      <div className={styles.productBody}>
        <Link href={`/pdp/${product.slug}`} className={styles.productTitleLink}>
          <h3 className={styles.productTitle}>{product.title}</h3>
        </Link>
        <p className={styles.productMeta}>ราคาและสถานะจากข้อมูลระบบจริง</p>
        <div className={styles.priceRow}>
          <span className={styles.price}>{formatBaht(price)}</span>
          {product.discountPrice !== null && product.discountPrice < product.price ? (
            <span className={styles.priceOld}>{formatBaht(product.price)}</span>
          ) : null}
        </div>
        <div className={styles.cardActions}>
          <button type="button" className={styles.addCartBtn} onClick={() => onAdd(product.id)} disabled={busy} aria-label={`เพิ่ม ${product.title} ลงตะกร้า`}>
            {busy ? 'กำลังเพิ่ม...' : 'เพิ่มลงตะกร้า'}
          </button>
          <Link href={`/preview/${product.id}`} className={styles.miniAction} aria-label={`ดูตัวอย่าง ${product.title}`}>
            <Icon name="eye" />
          </Link>
          <Link href={`/share?productId=${product.id}`} className={styles.miniAction} aria-label={`แชร์ ${product.title}`}>
            <Icon name="share" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function SearchInner({ tenantId: tenantProp }: { tenantId?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const tenantId = tenantProp ?? params.get('tenant') ?? 'default';

  const [query, setQuery] = useState(params.get('q') ?? '');
  const [selectedType, setSelectedType] = useState(params.get('type') ?? 'ALL');
  const [sortBy, setSortBy] = useState(params.get('sort') ?? 'RELEVANCE');
  const [page, setPage] = useState(Number(params.get('page') ?? '1') || 1);

  const debouncedQuery = useDebounce(query, 300);

  const [ui, setUi] = useState<SearchUiState>('LIFF_INIT');
  const [items, setItems] = useState<SearchCard[]>([]);
  const [facets, setFacets] = useState<FacetCount[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('search:history');
      if (raw) setHistory((JSON.parse(raw) as string[]).slice(0, 8));
    } catch {
      // private-mode storage: stay functional without history
    }
  }, []);

  useEffect(() => {
    setUi('IDLE');
  }, []);

  // URL sync (SSOT query params)
  useEffect(() => {
    const next = new URLSearchParams();
    if (query.trim()) next.set('q', query.trim());
    if (selectedType !== 'ALL') next.set('type', selectedType);
    if (sortBy !== 'RELEVANCE') next.set('sort', sortBy);
    if (page !== 1) next.set('page', String(page));
    const qs = next.toString();
    router.replace(qs ? `/search?${qs}` : '/search', { scroll: false });
  }, [query, selectedType, sortBy, page, router]);

  const runSearch = useCallback(async () => {
    setUi('LOADING');
    setError(null);
    setNotice(null);
    try {
      const res = await fetchCatalogSearch({
        query: debouncedQuery.trim() || undefined,
        productTypes: selectedType === 'ALL' ? [] : [selectedType],
        sortBy,
        page,
        limit: 12,
      });
      setItems(res.items);
      setFacets(res.facets);
      setTotalCount(res.totalCount);
      setUi('SUCCESS');
    } catch (e) {
      setItems([]);
      setError(e instanceof Error ? e.message : 'ค้นหาไม่สำเร็จ');
      setUi('ERROR');
    }
  }, [debouncedQuery, selectedType, sortBy, page]);

  // Zero-query discovery vs fetch
  useEffect(() => {
    if (ui === 'LIFF_INIT') return;
    const emptyQuery = !debouncedQuery.trim();
    const noFilters = selectedType === 'ALL' && sortBy === 'RELEVANCE' && page === 1;
    if (emptyQuery && noFilters) {
      setItems([]);
      setTotalCount(0);
      setUi('IDLE');
      return;
    }
    void runSearch();
  }, [ui === 'LIFF_INIT', debouncedQuery, selectedType, sortBy, page]);

  // Need rerun when ui transitions from LIFF_INIT handled by ui === 'LIFF_INIT' guard

  const handleAdd = useCallback(async (productId: string) => {
    setAddingId(productId);
    setNotice(null);
    try {
      await cartStore.add(productId, 1);
      setNotice('เพิ่มสินค้าลงตะกร้าแล้ว');
      // record history when adding from search
    } catch {
      setNotice('ไม่สามารถเพิ่มลงตะกร้าได้ในขณะนี้');
    } finally {
      setAddingId(null);
    }
  }, []);

  const pushHistory = useCallback((term: string) => {
    const t = term.trim();
    if (!t) return;
    setHistory((prev) => {
      const next = [t, ...prev.filter((h) => h !== t)].slice(0, 8);
      try {
        localStorage.setItem('search:history', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSearchSubmit = useCallback((e?: React.FormEvent) => {
    e?.preventDefault();
    pushHistory(query);
  }, [query, pushHistory]);

  const clearQuery = useCallback(() => {
    setQuery('');
    setItems([]);
    setUi('IDLE');
  }, []);

  const retry = useCallback(() => {
    void runSearch();
  }, [runSearch]);

  const trendingClick = useCallback((term: string) => {
    setQuery(term);
    pushHistory(term);
  }, [pushHistory]);

  const handleTypeChange = useCallback((key: string) => {
    setSelectedType(key);
    setPage(1);
  }, []);

  const handleSortChange = useCallback((key: string) => {
    setSortBy(key);
    setPage(1);
  }, []);

  const resultCountLabel = useMemo(() => {
    if (ui !== 'SUCCESS') return '';
    return `พบ ${totalCount || items.length} ผลลัพธ์`;
  }, [ui, totalCount, items.length]);

  const platform = useCapability('platform');

  return (
    <div className={styles.page} data-state={ui}>
      <a className={styles.skipLink} href="#search-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="กลับหน้า Hub">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9"/></svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Search / Discovery</small>
          </span>
        </Link>
        <div className={styles.topActions}>
          <Link href="/catalog" className={styles.iconLink} aria-label="แคตตาล็อก">
            <Icon name="search" />
            <span className={styles.iconLinkLabel}>แคตตาล็อก</span>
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
          <span>ผลการค้นหา ราคา สถานะสต็อก และป้ายสิทธิ์จากระบบจริง (SSOT) · ซ่อนรายการที่ถูกระงับทันที</span>
        </div>
      </div>

      <main id="search-main" className={styles.main} tabIndex={-1}>
        <div className={styles.layout}>
          <div className={styles.contentCol}>
            <section className={styles.hero} aria-labelledby="search-title">
              <p className={styles.heroEyebrow}>
                <Icon name="spark" />
                SOVEREIGN SEARCH
              </p>
              <h1 id="search-title" className={styles.heroTitle}>ค้นหาสินค้าและเนื้อหาที่ใช่สำหรับคุณ</h1>
              <p className={styles.heroLead}>
                ค้นพบหนังสือ คอร์สเรียน แพ็กเกจ และเนื้อหาจากคำค้นหาของคุณ
                โดยผลการจัดอันดับ ราคา สถานะสต็อก และป้ายสิทธิ์อ้างอิงจากระบบจริงของแพลตฟอร์ม
              </p>
            </section>

            <form className={styles.searchBar} onSubmit={handleSearchSubmit} role="search" aria-label="ค้นหาสินค้าและเนื้อหา">
              <div className={styles.searchInputWrap}>
                <span className={styles.searchIcon} aria-hidden="true"><Icon name="search" /></span>
                <input
                  type="search"
                  className={styles.searchInput}
                  aria-label="ช่องค้นหา"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหาหนังสือ คอร์ส หรือเนื้อหา..."
                  maxLength={500}
                />
                {query ? (
                  <button type="button" className={styles.clearBtn} aria-label="ล้างการค้นหา" onClick={clearQuery}>
                    ×
                  </button>
                ) : null}
              </div>
              <button type="submit" className={styles.searchBtn}>ค้นหา</button>
            </form>

            <div className={styles.filterBar} aria-label="ตัวกรองและเรียงลำดับ">
              <div className={styles.filterPills} role="tablist" aria-label="ประเภทสินค้า">
                {PRODUCT_TYPES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={selectedType === t.key}
                    className={`${styles.filterPill} ${selectedType === t.key ? styles.filterPillActive : ''}`}
                    onClick={() => handleTypeChange(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className={styles.sortPills} aria-label="เรียงลำดับ">
                {SORTS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    className={`${styles.sortPill} ${sortBy === s.key ? styles.sortPillActive : ''}`}
                    onClick={() => handleSortChange(s.key)}
                    aria-pressed={sortBy === s.key}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {notice ? <p role="status" aria-live="polite" className={styles.notice}>{notice}</p> : null}

            {ui === 'LIFF_INIT' && (
              <div className={styles.stateCard} role="status" aria-live="polite" aria-busy="true">
                <div className={styles.stateIcon} data-tone="gold"><Icon name="spark" /></div>
                <h2 className={styles.stateTitle}>กำลังเตรียมระบบค้นหา…</h2>
                <p className={styles.stateText}>ระบบกำลังเริ่มต้นบริบท LIFF และเตรียมข้อมูลสำหรับการแสดงผลอย่างปลอดภัย</p>
                <div className={styles.loadingBarWrap} aria-hidden="true"><div className={styles.loadingBar} /></div>
              </div>
            )}

            {ui === 'IDLE' && (
              <div className={styles.zeroState}>
                <div className={styles.stateCard}>
                  <div className={styles.stateIcon}><Icon name="ready" /></div>
                  <h2 className={styles.stateTitle}>ค้นหาสินค้าและเนื้อหา</h2>
                  <p className={styles.stateText}>พิมพ์คำค้นหา หรือเลือกคำยอดนิยมด้านล่างเพื่อเริ่มค้นพบ</p>
                </div>

                <section className={styles.zeroSection} aria-labelledby="trending-title">
                  <div className={styles.sectionHead}>
                    <h2 id="trending-title" className={styles.sectionTitle}>คำค้นหายอดนิยม</h2>
                  </div>
                  <div className={styles.chipRow}>
                    {TRENDING_TERMS.map((t) => (
                      <button key={t} type="button" className={styles.chip} onClick={() => trendingClick(t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                </section>

                {history.length > 0 && (
                  <section className={styles.zeroSection} aria-labelledby="history-title">
                    <div className={styles.sectionHead}>
                      <h2 id="history-title" className={styles.sectionTitle}>ประวัติการค้นหา</h2>
                      <button type="button" className={styles.sectionLinkBtn} onClick={() => { setHistory([]); try { localStorage.removeItem('search:history'); } catch {} }}>
                        ล้างประวัติ
                      </button>
                    </div>
                    <div className={styles.chipRow}>
                      {history.map((h) => (
                        <button key={h} type="button" className={styles.chip} onClick={() => trendingClick(h)}>
                          {h}
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section className={styles.zeroSection} aria-labelledby="shortcuts-title">
                  <div className={styles.sectionHead}>
                    <h2 id="shortcuts-title" className={styles.sectionTitle}>ทางลัดการค้นพบ</h2>
                  </div>
                  <ul className={styles.railList}>
                    <li><Link href="/recommendations" className={styles.railLink}>สินค้าแนะนำ <span>→</span></Link></li>
                    <li><Link href="/flash-sale" className={styles.railLink}>Flash Sale <span>→</span></Link></li>
                    <li><Link href="/campaigns" className={styles.railLink}>แคมเปญ <span>→</span></Link></li>
                    <li><Link href="/catalog" className={styles.railLink}>แคตตาล็อกทั้งหมด <span>→</span></Link></li>
                    <li><Link href="/storefront" className={styles.railLink}>หน้าร้านค้า <span>→</span></Link></li>
                  </ul>
                </section>
              </div>
            )}

            {ui === 'LOADING' && (
              <div className={styles.skeletonGrid} aria-label="กำลังค้นหา" aria-busy="true">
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
            )}

            {ui === 'ERROR' && (
              <div className={styles.stateCard} role="alert">
                <div className={styles.stateIcon} data-tone="error"><Icon name="error" /></div>
                <h2 className={styles.stateTitle}>ค้นหาไม่สำเร็จ</h2>
                <p className={styles.stateText} role="alert">{error ?? 'ไม่สามารถค้นหาได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'}</p>
                <div className={styles.stateActions}>
                  <button type="button" className={styles.primaryBtn} onClick={retry}>ลองใหม่</button>
                  <Link href="/catalog" className={styles.ghostBtn}>ไปที่แคตตาล็อก</Link>
                </div>
              </div>
            )}

            {ui === 'SUCCESS' && items.length === 0 && (
              <div className={styles.stateCard}>
                <div className={styles.stateIcon} data-tone="gold"><Icon name="search" /></div>
                <h2 className={styles.stateTitle}>ไม่พบผลลัพธ์ที่ตรงกับคำค้นหา</h2>
                <p className={styles.stateText}>ลองตรวจคำค้นหา ใช้คำที่ใกล้เคียง หรือล้างตัวกรอง/ประเภทเพื่อดูสินค้าทั้งหมด</p>
                <div className={styles.stateActions}>
                  <button type="button" className={styles.primaryBtn} onClick={clearQuery}>ล้างคำค้นหา</button>
                  <button type="button" className={styles.secondaryBtn} onClick={() => { setSelectedType('ALL'); setSortBy('RELEVANCE'); setPage(1); }}>ล้างตัวกรอง</button>
                  <Link href="/catalog" className={styles.ghostBtn}>เปิดแคตตาล็อก</Link>
                  <Link href="/flash-sale" className={styles.ghostBtn}>Flash Sale</Link>
                  <Link href="/support" className={styles.ghostBtn}>ช่วยเหลือ</Link>
                </div>
              </div>
            )}

            {ui === 'SUCCESS' && items.length > 0 && (
              <section aria-labelledby="results-title">
                <div className={styles.resultsHead}>
                  <div>
                    <h2 id="results-title" className={styles.sectionTitle}>ผลการค้นหา</h2>
                    <p className={styles.sectionLead}>{resultCountLabel}</p>
                  </div>
                </div>
                {facets.length > 0 && (
                  <div className={styles.facetRow} aria-label="ตัวกรองจากผลลัพธ์">
                    {facets.slice(0, 12).map((f) => (
                      <span key={`${f.facetName}-${f.value}`} className={styles.facetChip}>
                        {f.value} ({f.count})
                      </span>
                    ))}
                  </div>
                )}
                <div className={styles.productGrid}>
                  {items.map((it) => (
                    <ProductCardView key={it.id} product={it} onAdd={(id) => void handleAdd(id)} busy={addingId === it.id} />
                  ))}
                </div>
                <div className={styles.pagination}>
                  <button type="button" className={styles.ghostBtn} disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>ก่อนหน้า</button>
                  <span className={styles.pageInfo}>หน้า {page}</span>
                  <button type="button" className={styles.ghostBtn} onClick={() => setPage((p) => p + 1)}>ถัดไป</button>
                </div>
              </section>
            )}

            <section className={styles.semanticSection} aria-labelledby="semantic-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Semantic Search</p>
                  <h2 id="semantic-title" className={styles.sectionTitle}>ค้นหาเชิงความหมาย</h2>
                  <p className={styles.sectionLead}>ค้นหาจากเนื้อหาและบริบทด้วยภาษาธรรมชาติ</p>
                </div>
              </div>
              <SemanticSearchInput />
            </section>
          </div>

          <aside className={styles.rail} aria-label="การค้นพบเพิ่มเติม">
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>ทางลัด</h2>
              <p className={styles.railText}>ไปต่อที่หน้าที่เกี่ยวข้องกับการค้นหาและการตัดสินใจซื้อ</p>
              <ul className={styles.railList}>
                <li><Link href="/recommendations" className={styles.railLink}>สินค้าแนะนำ <span>→</span></Link></li>
                <li><Link href="/flash-sale" className={styles.railLink}>Flash Sale <span>→</span></Link></li>
                <li><Link href="/campaigns" className={styles.railLink}>แคมเปญ <span>→</span></Link></li>
                <li><Link href="/group-buy/active" className={styles.railLink}>ห้องรวมกลุ่ม <span>→</span></Link></li>
                <li><Link href="/share/preview" className={styles.railLink}>ตัวอย่างลิงก์แชร์ <span>→</span></Link></li>
                <li><Link href="/catalog" className={styles.railLink}>แคตตาล็อก <span>→</span></Link></li>
                <li><Link href="/cart" className={styles.railLink}>ตะกร้าสินค้า <span>→</span></Link></li>
              </ul>
            </div>
            <div className={styles.railCard}>
              <h2 className={styles.railTitle}>สถานะการค้นหา</h2>
              <p className={styles.railText}>
                State: <strong className={styles.statusValue}>{ui}</strong>
                <br />
                ผลลัพธ์: <strong className={styles.statusValueText}>{items.length}</strong>
                <br />
                จำนวนทั้งหมด: <strong className={styles.statusValueGold}>{totalCount}</strong>
              </p>
            </div>
            {facets.length > 0 && (
              <div className={styles.railCard}>
                <h2 className={styles.railTitle}>ตัวกรองจากผลลัพธ์</h2>
                <ul className={styles.railList}>
                  {facets.slice(0, 8).map((f) => (
                    <li key={`${f.facetName}-${f.value}`} className={styles.railText}>
                      {f.facetName}: {f.value} ({f.count})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

export function SearchExperience(props: { tenantId?: string }) {
  return (
    <Suspense fallback={<div className={styles.page} data-state="LIFF_INIT"><div className={styles.main}><div className={styles.stateCard}><p className={styles.stateTitle}>กำลังเตรียมการค้นหา...</p><p className={styles.stateText}>กำลังโหลดบริบทการใช้งาน</p></div></div></div>}>
      <SearchInner {...props} />
    </Suspense>
  );
}

export default SearchExperience;
