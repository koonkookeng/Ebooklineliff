// SSOT screenshot/0_home/home.md — Omni-Apex E-Book & Course Storefront Home.
// Canonical: apps/frontend/components/home/StorefrontHomepage.tsx
// - Thin frontend / SSOT: all prices, discounts, offer badges, sections and
//   trust data come from backend APIs; no net-price math or account numbers
//   are computed or hardcoded on the client.
// - 3 responsive breakpoints (desktop 1440 / tablet 1024 / mobile 390) live in
//   home-storefront.module.css; state machine via useHomeData (5 states).
'use client';

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ProductCard, StorefrontFeed, StorefrontTrust } from '@repo/shared';
import { useCapability } from '../../platform/application/use-capability';
import { useSessionView } from '../../platform/application/use-session-view';
import { cartStore } from '../../stores/useCartStore';
import type { SearchCard } from '../../lib/product-search';
import { fetchPredictive } from '../../lib/product-search';
import { buildContextHeaders, type StorefrontRequestContext } from '../../lib/context-headers';
import { HomeIcon, type HomeIconName } from './HomeIcons';
import { HomeProductCard } from './HomeProductCard';
import { HomeTrustPanel } from './HomeTrustPanel';
import { HomeBottomNav, HomeSidebar, HomeTopBar, HomeTrustSheet } from './HomeChrome';
import { useHomeData } from './use-home-data';
import { sectionIconName } from './home-utils';
import styles from './home-storefront.module.css';

type FilterId = 'all' | 'ebook' | 'course' | 'bundle' | 'bestseller' | 'free';

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'ebook', label: 'E-Book' },
  { id: 'course', label: 'คอร์สออนไลน์' },
  { id: 'bundle', label: 'ชุดสุดคุ้ม' },
  { id: 'bestseller', label: 'ขายดี' },
  { id: 'free', label: 'ทดลองอ่านฟรี' },
];

interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string | null;
  targetUrl: string;
  cta: string;
}

const SECTION_LINKS: Record<string, string> = {
  'bestselling-ebooks': '/catalog?productTypes=EBOOK&sortBy=POPULARITY',
  'featured-courses': '/catalog?productTypes=ELEARNING_COURSE',
  'value-bundles': '/catalog?productTypes=HYBRID_BUNDLE',
  'tech-ai-coding': '/catalog?sortBy=POPULARITY',
  'business-sales-real-estate': '/catalog',
  'psychology-growth': '/catalog',
  'new-releases': '/catalog?sortBy=NEWEST',
  'free-preview': '/catalog',
};

function buildHeroSlides(feed: StorefrontFeed): HeroSlide[] {
  if (feed.banners.length > 0) {
    return feed.banners.map((banner, index) => ({
      id: banner.id,
      title: banner.title,
      subtitle: 'โปรโมชันและคอร์สแนะนำประจำสัปดาห์จาก Omni-Apex Storefront',
      imageUrl: banner.imageUrl,
      targetUrl: banner.targetUrl || '/catalog',
      cta: index % 2 === 0 ? 'เริ่มเรียนทันที' : 'ทดลองอ่าน E-Book',
    }));
  }
  const featured = feed.featuredProducts.length > 0 ? feed.featuredProducts : feed.bestsellerProducts;
  if (featured.length > 0) {
    return featured.slice(0, 3).map((product) => ({
      id: product.id,
      title: product.title,
      subtitle: product.authorName
        ? `โดย ${product.authorName} · ${product.offerLabel}`
        : 'คัดสรรจากสินค้าจริงในร้าน Omni-Apex',
      imageUrl: product.coverImageUrl,
      targetUrl: `/pdp/${product.slug}`,
      cta: product.productType === 'ELEARNING_COURSE' ? 'เริ่มเรียนทันที' : 'ทดลองอ่าน E-Book',
    }));
  }
  return [
    {
      id: 'storefront-hero',
      title: 'E-Book และคอร์สคุณภาพสำหรับทุกเป้าหมาย',
      subtitle: 'ค้นพบหนังสือ คอร์สเรียน และชุดสุดคุ้มจาก Omni-Apex Storefront',
      imageUrl: null,
      targetUrl: '/catalog',
      cta: 'เริ่มเรียนทันที',
    },
  ];
}

function filterProducts(feed: StorefrontFeed, filter: FilterId): ProductCard[] {
  const map = new Map<string, ProductCard>();
  for (const section of feed.sections) {
    for (const item of section.items) map.set(item.id, item);
  }
  for (const item of [...feed.featuredProducts, ...feed.bestsellerProducts, ...feed.newReleases]) {
    map.set(item.id, item);
  }
  const all = [...map.values()];
  switch (filter) {
    case 'ebook':
      return all.filter((item) => item.productType === 'EBOOK');
    case 'course':
      return all.filter((item) => item.productType === 'ELEARNING_COURSE');
    case 'bundle':
      return all.filter((item) => item.productType === 'HYBRID_BUNDLE');
    case 'bestseller':
      return all.filter((item) => item.isBestseller);
    case 'free':
      return all.filter((item) => item.hasFreePreview);
    default:
      return all;
  }
}

function HomeLoadingSkeleton() {
  return (
    <div className={styles.loadingWrap} aria-busy="true" aria-label="กำลังโหลดข้อมูลร้านค้า">
      <div className={styles.skeletonHero} />
      <div className={styles.skeletonPills} aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span key={index} className={styles.skeletonPill} />
        ))}
      </div>
      <div className={styles.skeletonSectionGrid}>
        {Array.from({ length: 4 }, (_, sectionIndex) => (
          <div key={sectionIndex} className={styles.skeletonSection}>
            <span className={styles.skeletonHeading} />
            <div className={styles.skeletonCardRow}>
              {Array.from({ length: 3 }, (_, cardIndex) => (
                <div key={cardIndex} className={styles.skeletonCard}>
                  <div className={styles.skeletonMedia} />
                  <div className={styles.skeletonLine} />
                  <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StorefrontHomepageInner() {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? 'default';
  const platform = useCapability('platform');
  const session = useSessionView();

  const context = useMemo<StorefrontRequestContext>(
    () => ({
      personaType: 'BUYER',
      twoFactorVerified: Boolean(session?.userId),
      locale: 'th-TH',
      currency: 'THB',
      country: 'TH',
    }),
    [session?.userId],
  );

  const { state, trustState, feed, trust, error, trustError, retry, retryTrust } = useHomeData(
    tenantId,
    platform,
    context,
  );

  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [trustSheetOpen, setTrustSheetOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [heroIndex, setHeroIndex] = useState(0);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchCard[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    cartStore.hydrate();
    void cartStore.refresh();
  }, []);

  // ⌘K / Ctrl+K / `/` focuses command search; Escape closes the dropdown.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (
        (event.key === '/' && !typing) ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')
      ) {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
      if (event.key === 'Escape') {
        setSearchOpen(false);
        if (document.activeElement === searchRef.current) searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Instant backend predictive search (debounced) for the command palette.
  useEffect(() => {
    const term = query.trim();
    if (term.length === 0) {
      setSuggestions([]);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      fetchPredictive(term, 5)
        .then((results) => {
          if (cancelled) return;
          setSuggestions(results);
          setSearchLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setSuggestions([]);
          setSearchLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const slides = useMemo(() => buildHeroSlides(feed), [feed]);
  const safeHeroIndex = slides.length > 0 ? heroIndex % slides.length : 0;
  const currentSlide = slides[safeHeroIndex];

  useEffect(() => {
    if (slides.length <= 1) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setHeroIndex((index) => (index + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const sections = feed.sections ?? [];
  const hasAnyProducts =
    sections.some((section) => section.items.length > 0) ||
    feed.featuredProducts.length > 0 ||
    feed.bestsellerProducts.length > 0 ||
    feed.newReleases.length > 0;
  const productCount = useMemo(() => filterProducts(feed, 'all').length, [feed]);
  const filteredProducts = useMemo(
    () => (activeFilter === 'all' ? [] : filterProducts(feed, activeFilter)),
    [feed, activeFilter],
  );

  const handleAdd = useCallback(async (product: ProductCard) => {
    setAddingId(product.id);
    setNotice(null);
    try {
      await cartStore.add(product.id, 1);
      const snapshot = cartStore.getSnapshot();
      if (snapshot.error) {
        setNotice('ไม่สามารถเพิ่มลงตะกร้าได้ กรุณาเข้าสู่ระบบแล้วลองใหม่อีกครั้ง');
      } else {
        setNotice(`เพิ่ม "${product.title}" ลงตะกร้าแล้ว`);
      }
    } catch {
      setNotice('ไม่สามารถเพิ่มลงตะกร้าได้ในขณะนี้');
    } finally {
      setAddingId(null);
    }
  }, []);

  const shellLabel =
    platform === 'LINE_LIFF'
      ? 'LINE Mini App Shell'
      : platform === 'WEB'
        ? 'Web Portal Shell'
        : 'Detecting shell…';
  const userName = session?.displayName ?? null;
  const twoFactorVerified = Boolean(session?.userId);
  const currency = context.currency ?? 'THB';
  const locale = context.locale ?? 'th-TH';
  const country = context.country ?? 'TH';
  const activeFilterLabel = FILTERS.find((item) => item.id === activeFilter)?.label ?? 'ทั้งหมด';

  const contextHeaderPreview = useMemo(() => buildContextHeaders(context), [context]);

  return (
    <div
      className={styles.page}
      data-state={state}
      data-platform={platform ?? 'UNKNOWN'}
      data-context-headers={Object.keys(contextHeaderPreview).join(',')}
    >
      <a className={styles.skipLink} href="#home-main">
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <HomeTopBar
        query={query}
        onQueryChange={(value) => {
          setQuery(value);
          setSearchOpen(true);
        }}
        searchRef={searchRef}
        platform={platform}
        locale={locale}
        currency={currency}
        country={country}
        cartCount={cartCount}
        userName={userName}
        twoFactorVerified={twoFactorVerified}
        onOpenMenu={() => setDrawerOpen(true)}
        onOpenTrust={() => setTrustSheetOpen(true)}
        suggestions={suggestions}
        searchLoading={searchLoading}
        searchOpen={searchOpen}
        onSearchFocus={() => setSearchOpen(true)}
        onSearchBlur={() => window.setTimeout(() => setSearchOpen(false), 140)}
      />

      <div className={styles.shell}>
        <HomeSidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} tenantId={tenantId} />
        {drawerOpen ? (
          <button
            type="button"
            className={styles.drawerScrim}
            aria-label="ปิดเมนู"
            onClick={() => setDrawerOpen(false)}
          />
        ) : null}

        <main id="home-main" className={styles.main} tabIndex={-1}>
          {state === 'LIFF_INIT' ? (
            <div className={styles.initState} role="status" aria-live="polite">
              <div className={styles.initCard}>
                <span className={styles.initIcon}>
                  <HomeIcon name="spark" size={26} />
                </span>
                <h1 className={styles.initTitle}>กำลังเตรียมหน้าร้าน Omni-Apex…</h1>
                <p className={styles.initText}>
                  ตรวจสอบ LIFF Shell และเตรียมบริบทความปลอดภัยสำหรับการเลือกชมสินค้า
                </p>
                <div className={styles.initShimmer} aria-hidden="true" />
              </div>
              <HomeLoadingSkeleton />
            </div>
          ) : null}

          {state === 'IDLE' ? (
            <div className={styles.stateCard} role="status" aria-live="polite">
              <h1 className={styles.initTitle}>หน้าร้านพร้อมโหลดข้อมูล</h1>
              <p className={styles.initText}>กำลังเริ่มต้นคำขอไปยังระบบร้านค้า</p>
              <button type="button" className={styles.retryButton} onClick={retry}>
                โหลดหน้าร้าน
              </button>
            </div>
          ) : null}

          {state === 'LOADING' ? <HomeLoadingSkeleton /> : null}

          {state === 'ERROR' ? (
            <div className={styles.stateCard} role="alert">
              <span className={styles.errorIcon}>
                <HomeIcon name="error" size={28} />
              </span>
              <h1 className={styles.stateTitle}>โหลดหน้าร้านไม่สำเร็จ</h1>
              <p className={styles.initText}>
                ไม่สามารถดึงข้อมูลสินค้าและความน่าเชื่อถือได้ในขณะนี้
                {error ? ` (${error})` : ''} กรุณาลองใหม่อีกครั้ง
              </p>
              <div className={styles.stateActions}>
                <button type="button" className={styles.retryButton} onClick={retry}>
                  <HomeIcon name="refresh" size={15} /> ลองใหม่
                </button>
                <Link href="/catalog" className={styles.secondaryLink}>
                  ไปที่แคตตาล็อก
                </Link>
              </div>
            </div>
          ) : null}

          {state === 'SUCCESS' && currentSlide ? (
            <>
              <section className={styles.hero} aria-labelledby="home-hero-title">
                <div className={styles.heroBackdrop} aria-hidden="true">
                  {currentSlide.imageUrl ? (
                    <img src={currentSlide.imageUrl} alt="" className={styles.heroImage} />
                  ) : null}
                </div>
                <div className={styles.heroCopy}>
                  <span className={styles.heroEyebrow}>
                    <HomeIcon name="spark" size={14} /> Omni-Apex Storefront · {shellLabel}
                  </span>
                  <h1 id="home-hero-title" className={styles.heroTitle}>
                    {currentSlide.title}
                  </h1>
                  <p className={styles.heroSubtitle}>{currentSlide.subtitle}</p>
                  <div className={styles.heroActions}>
                    <Link href={currentSlide.targetUrl} className={styles.primaryCta}>
                      {currentSlide.cta}
                      <HomeIcon name="arrowRight" size={15} />
                    </Link>
                    <Link href="/catalog" className={styles.secondaryCta}>
                      สำรวจทั้งหมด
                    </Link>
                  </div>
                </div>
                {slides.length > 1 ? (
                  <div className={styles.heroControls}>
                    <button
                      type="button"
                      className={styles.heroArrow}
                      aria-label="สไลด์ก่อนหน้า"
                      onClick={() => setHeroIndex((index) => (index - 1 + slides.length) % slides.length)}
                    >
                      <HomeIcon name="chevronLeft" size={16} />
                    </button>
                    <span className={styles.heroDots} aria-hidden="true">
                      {slides.map((slide, index) => (
                        <i key={slide.id} data-active={index === safeHeroIndex ? 'true' : 'false'} />
                      ))}
                    </span>
                    <button
                      type="button"
                      className={styles.heroArrow}
                      aria-label="สไลด์ถัดไป"
                      onClick={() => setHeroIndex((index) => (index + 1) % slides.length)}
                    >
                      <HomeIcon name="chevronRight" size={16} />
                    </button>
                  </div>
                ) : null}
              </section>

              <div className={styles.quickPills} role="group" aria-label="ตัวกรองสินค้าด่วน">
                {FILTERS.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    className={styles.quickPill}
                    data-active={activeFilter === filter.id ? 'true' : 'false'}
                    aria-pressed={activeFilter === filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {feed.categories.length > 0 ? (
                <div className={styles.categoryStrip} aria-label="หมวดหมู่จากระบบ">
                  {feed.categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/catalog?category=${encodeURIComponent(category.slug)}`}
                      className={styles.categoryChip}
                    >
                      {category.name}
                    </Link>
                  ))}
                  <span className={styles.catalogMeta}>{productCount} รายการพร้อมขาย</span>
                </div>
              ) : null}

              {!hasAnyProducts ? (
                <div className={styles.stateCard}>
                  <h2 className={styles.stateTitle}>ยังไม่มีสินค้าในระบบ</h2>
                  <p className={styles.initText}>
                    ระบบยังไม่มีสินค้าที่เผยแพร่ในขณะนี้ คุณสามารถกลับมาดูอีกครั้งหรือเปิดแคตตาล็อก
                  </p>
                  <Link href="/catalog" className={styles.primaryCta}>
                    เปิดแคตตาล็อก
                  </Link>
                </div>
              ) : activeFilter !== 'all' ? (
                <section className={styles.filteredSection} aria-labelledby="home-filtered-title">
                  <header className={styles.sectionHead}>
                    <div>
                      <p className={styles.sectionEyebrow}>Quick Filter</p>
                      <h2 id="home-filtered-title" className={styles.sectionTitle}>
                        {activeFilterLabel}
                        <span className={styles.countBadge}>{filteredProducts.length}</span>
                      </h2>
                    </div>
                    <button
                      type="button"
                      className={styles.clearFilterBtn}
                      onClick={() => setActiveFilter('all')}
                    >
                      ล้างตัวกรอง
                    </button>
                  </header>
                  {filteredProducts.length === 0 ? (
                    <p className={styles.sectionEmpty}>ยังไม่มีสินค้าในตัวกรองนี้</p>
                  ) : (
                    <div className={styles.filteredGrid}>
                      {filteredProducts.map((product) => (
                        <HomeProductCard
                          key={product.id}
                          product={product}
                          currency={currency}
                          locale={locale}
                          onAdd={(item) => void handleAdd(item)}
                          busy={addingId === product.id}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <div className={styles.sectionsGrid}>
                  {sections.map((section) => (
                    <section
                      key={section.id}
                      className={styles.categorySection}
                      aria-labelledby={`home-section-${section.id}`}
                    >
                      <header className={styles.sectionHead}>
                        <div className={styles.sectionTitleWrap}>
                          <span className={styles.sectionIcon} aria-hidden="true">
                            <HomeIcon name={sectionIconName(section.icon)} size={18} />
                          </span>
                          <div>
                            <h2 id={`home-section-${section.id}`} className={styles.sectionTitle}>
                              {section.title}
                            </h2>
                            <p className={styles.sectionSubtitle}>{section.subtitle}</p>
                          </div>
                        </div>
                        <Link href={SECTION_LINKS[section.id] ?? '/catalog'} className={styles.sectionLink}>
                          ดูทั้งหมด <HomeIcon name="arrowRight" size={14} />
                        </Link>
                      </header>
                      {section.items.length === 0 ? (
                        <p className={styles.sectionEmpty}>ยังไม่มีสินค้าในหมวดนี้</p>
                      ) : (
                        <div className={styles.sectionRail}>
                          {section.items.map((product) => (
                            <HomeProductCard
                              key={`${section.id}-${product.id}`}
                              product={product}
                              currency={currency}
                              locale={locale}
                              onAdd={(item) => void handleAdd(item)}
                              busy={addingId === product.id}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              )}

              {sectionCountLabel(sections) === 0 && hasAnyProducts ? (
                <p className={styles.sectionEmpty}>ยังไม่มีหมวดสินค้าในขณะนี้</p>
              ) : null}

              <details className={styles.trustAccordion}>
                <summary>
                  <span>
                    <HomeIcon name="shield" size={17} /> Trust &amp; Payment Security
                  </span>
                  <HomeIcon name="chevronDown" size={16} />
                </summary>
                <HomeTrustPanel
                  state={trustState}
                  trust={trust}
                  error={trustError}
                  onRetry={retryTrust}
                  compact
                />
              </details>

              <footer className={styles.footer}>
                <div>
                  <strong>OMNI-APEX Storefront</strong>
                  <span>ราคา ส่วนลด และสิทธิ์การเข้าถึงอ้างอิงจาก Backend กลาง (SSOT)</span>
                </div>
                <div className={styles.footerLinks}>
                  <Link href="/verify/certificate/sample-certificate">ตรวจสอบใบรับรอง</Link>
                  <Link href="/support">ช่วยเหลือ</Link>
                  <Link href="/dispute">ข้อพิพาท</Link>
                </div>
              </footer>
            </>
          ) : null}
        </main>

        <aside className={styles.trustPanel} aria-label="Trust & Payment Security">
          <HomeTrustPanel
            state={trustState}
            trust={trust}
            error={trustError}
            onRetry={retryTrust}
          />
        </aside>
      </div>

      <HomeBottomNav cartCount={cartCount} onOpenTrust={() => setTrustSheetOpen(true)} />

      <HomeTrustSheet
        open={trustSheetOpen}
        onClose={() => setTrustSheetOpen(false)}
        state={trustState}
        trust={trust}
        error={trustError}
        onRetry={retryTrust}
      />

      {notice ? (
        <div className={styles.toast} role="status" aria-live="polite">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="ปิดข้อความแจ้งเตือน">
            <HomeIcon name="close" size={15} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function sectionCountLabel(sections: Array<{ items: unknown[] }>): number {
  return sections.length;
}

export function StorefrontHomepage() {
  return (
    <Suspense
      fallback={
        <div className={styles.page} data-state="LIFF_INIT">
          <div className={styles.initState} role="status" aria-live="polite">
            <div className={styles.initCard}>
              <span className={styles.initIcon}>
                <HomeIcon name="spark" size={26} />
              </span>
              <h1 className={styles.initTitle}>กำลังเตรียมหน้าร้าน Omni-Apex…</h1>
              <p className={styles.initText}>กำลังตรวจสอบบริบทการใช้งาน</p>
              <div className={styles.initShimmer} aria-hidden="true" />
            </div>
          </div>
        </div>
      }
    >
      <StorefrontHomepageInner />
    </Suspense>
  );
}

export default StorefrontHomepage;
