// SSOT Phase 166 — Sovereign Apex PDP (product detail + buy box + trust).
// Real wiring: product detail fetch + cart store. No fake data.
'use client';

import React, { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import type { ProductDetail } from '@repo/shared';
import { effectivePrice } from '@repo/shared';
import { fetchProductDetail } from '../../lib/storefront';
import { cartStore } from '../../stores/useCartStore';
import { PreviewModal, type PreviewKind } from './PreviewModal';
import styles from './pdp.module.css';

export type PdpUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface Props {
  tenantId?: string;
  slug?: string;
  product?: ProductDetail | null;
  uiState?: PdpUiState;
  previewAssetUrl?: string | null;
  onRetry?: () => void;
  onAddToCart?: (product: ProductDetail) => void;
  onBuyNow?: (product: ProductDetail) => void;
  shareSlot?: React.ReactNode;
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

function formatBaht(value: number): string {
  return `฿${value.toLocaleString('th-TH')}`;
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
    case 'back':
      return <svg {...common}><path d="m15 18-6-6 6-6" /></svg>;
    case 'share':
      return <svg {...common}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 11 7.6-4.9M8.2 13l7.6 4.9" /></svg>;
    case 'eye':
      return <svg {...common}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.7" /></svg>;
    case 'spark':
      return <svg {...common}><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" /></svg>;
    case 'shield':
      return <svg {...common}><path d="M12 3 20 6v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V6l8-3Z" /><path d="m9 12 2 2 4-5" /></svg>;
    case 'error':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /><path d="M9 9l6 6" /></svg>;
    case 'ready':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /><path d="M12 8v8" /></svg>;
    case 'book':
      return <svg {...common}><path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5Z" /><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H18" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

export function ProductDetailPage(props: Props = {}) {
  const params = useParams<{ slug?: string | string[] }>();
  const search = useSearchParams();
  const slug = props.slug ?? (Array.isArray(params?.slug) ? params.slug[0] : params?.slug);
  const tenantId = props.tenantId ?? search?.get('tenant') ?? undefined;

  const controlled = props.uiState !== undefined;

  const [state, setUiState] = useState<PdpUiState>('LIFF_INIT');
  const [productData, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'curriculum'>('overview');
  const [preview, setPreview] = useState<PreviewKind | null>(null);
  const [adding, setAdding] = useState(false);
  const [buying, setBuying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const uiState = controlled ? (props.uiState as PdpUiState) : state;
  const product = controlled ? (props.product ?? null) : productData;

  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const cartCount = cart.digitalItems.length + cart.physicalItems.length;

  useEffect(() => {
    cartStore.hydrate();
  }, []);

  const load = useCallback(async () => {
    if (!slug) {
      setUiState('ERROR');
      setError('ไม่พบรหัสสินค้า');
      return;
    }
    setUiState('LOADING');
    setError(null);
    try {
      const data = await fetchProductDetail(slug, tenantId);
      setProduct(data);
      setUiState('SUCCESS');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ไม่สามารถโหลดสินค้าได้');
      setUiState('ERROR');
    }
  }, [slug, tenantId]);

  useEffect(() => {
    if (controlled) return;
    setUiState('LIFF_INIT');
    const timer = setTimeout(() => {
      void load();
    }, 120);
    return () => clearTimeout(timer);
  }, [load, controlled]);

  const handleRetry = useCallback(() => {
    if (props.onRetry) props.onRetry();
    void load();
  }, [props.onRetry, load]);

  const handleAddToCart = useCallback(async () => {
    if (!product) return;
    if (props.onAddToCart) {
      props.onAddToCart(product);
      return;
    }
    setAdding(true);
    setNotice(null);
    try {
      await cartStore.add(product.id, 1);
      setNotice('เพิ่มสินค้าลงตะกร้าแล้ว');
    } catch {
      setNotice('ไม่สามารถเพิ่มลงตะกร้าได้ในขณะนี้');
    } finally {
      setAdding(false);
    }
  }, [product, props.onAddToCart]);

  const handleBuyNow = useCallback(async () => {
    if (!product) return;
    if (props.onBuyNow) {
      props.onBuyNow(product);
      return;
    }
    setBuying(true);
    setNotice(null);
    try {
      await cartStore.add(product.id, 1);
      if (typeof window !== 'undefined') window.location.href = '/checkout';
    } catch {
      setNotice('ไม่สามารถดำเนินการซื้อได้ในขณะนี้');
    } finally {
      setBuying(false);
    }
  }, [product, props.onBuyNow]);

  const openPreview = (): void => {
    if (!product) return;
    if (product.productType === 'EBOOK') setPreview('EBOOK_SAMPLE');
    else if (product.productType === 'ELEARNING_COURSE' || product.productType === 'LIVE_CLASS') setPreview('COURSE_TRAILER');
  };

  const showPreview = product?.productType === 'EBOOK' || product?.productType === 'ELEARNING_COURSE' || product?.productType === 'LIVE_CLASS';

  return (
    <div className={styles.page} data-state={uiState}>
      <a className={styles.skipLink} href="#pdp-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <Link href="/storefront" className={styles.brand} aria-label="กลับหน้าร้าน">
          <span className={styles.brandMark} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3 20 7v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V7l8-4Z" fill="currentColor" opacity=".9"/></svg>
          </span>
          <span className={styles.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Product Detail</small>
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
          <span className={styles.utilityPill}>Tenant: <strong>{tenantId ?? 'default'}</strong></span>
        </div>
        <div className={styles.utilityMeta}>
          <span>ราคาและสต็อกจากระบบจริง (SSOT)</span>
        </div>
      </div>

      <main id="pdp-main" className={styles.main} tabIndex={-1}>
        {uiState === 'LIFF_INIT' ? (
          <div className={styles.stateCard} role="status" aria-live="polite">
            <div className={styles.stateIcon} data-tone="gold"><Icon name="spark" /></div>
            <h2 className={styles.stateTitle}>กำลังเตรียมหน้าสินค้า...</h2>
            <p className={styles.stateText}>ระบบกำลังเริ่มต้นบริบท LIFF และเตรียมข้อมูลสำหรับการแสดงผลอย่างปลอดภัย</p>
            <div className={styles.loadingBarWrap} aria-hidden="true" />
          </div>
        ) : null}

        {uiState === 'IDLE' ? (
          <div className={styles.stateCard}>
            <div className={styles.stateIcon}><Icon name="ready" /></div>
            <h2 className={styles.stateTitle}>หน้าสินค้าพร้อมโหลดข้อมูล</h2>
            <p className={styles.stateText}>กดโหลดเพื่อดึงรายละเอียดสินค้าล่าสุดจากระบบ</p>
            <div className={styles.stateActions}>
              <button type="button" className={styles.primaryBtn} onClick={() => void load()}>โหลดสินค้า</button>
              <Link href="/storefront" className={styles.ghostBtn}>กลับหน้าร้าน</Link>
            </div>
          </div>
        ) : null}

        {uiState === 'LOADING' ? (
          <div className={styles.stateCard} aria-busy="true" aria-live="polite">
            <div className={styles.skeletonCard}>
              <div className={styles.skeletonMedia} />
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLine} />
              <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
            </div>
            <p className={styles.stateText}>กำลังโหลดแกลเลอรีและ Buy Box...</p>
          </div>
        ) : null}

        {uiState === 'ERROR' ? (
          <div className={styles.stateCard} role="alert">
            <div className={styles.stateIcon} data-tone="error"><Icon name="error" /></div>
            <h2 className={styles.stateTitle}>ไม่พบข้อมูลสินค้า</h2>
            <p className={styles.stateText}>{error ?? 'สินค้าอาจถูกปิดการขายหรือการเชื่อมต่อขัดข้อง'}</p>
            <div className={styles.stateActions}>
              <button type="button" className={styles.primaryBtn} onClick={handleRetry}>ลองใหม่</button>
              <Link href="/storefront" className={styles.ghostBtn}>กลับหน้าร้าน</Link>
            </div>
          </div>
        ) : null}

        {uiState === 'SUCCESS' && product ? (
          <>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/storefront">Storefront</Link>
              <span>/</span>
              <Link href="/catalog">Catalog</Link>
              <span>/</span>
              <span>{product.title}</span>
            </nav>

            <section className={styles.stage} aria-labelledby="pdp-title">
              <div className={styles.mediaGallery} data-testid="pdp-media-gallery">
                <div className={styles.mediaMain}>
                  <img src={product.coverImageUrl} alt={product.title} className={styles.mediaImg} />
                  <span className={styles.typeBadge}>{productTypeLabel(product.productType)}</span>
                </div>
                <div className={styles.mediaActions}>
                  {showPreview ? (
                    <button type="button" className={styles.ghostBtn} onClick={openPreview} aria-label="ดูตัวอย่างสินค้า">
                      <Icon name="eye" />
                      {product.productType === 'EBOOK' ? 'ทดลองอ่านตัวอย่าง' : 'ทดลองเรียนบทแรก'}
                    </button>
                  ) : null}
                  <Link href={`/share?productId=${encodeURIComponent(product.id)}`} className={styles.ghostBtn} aria-label="แชร์สินค้า">
                    <Icon name="share" />
                    แชร์
                  </Link>
                  <Link href={`/share/preview?productId=${encodeURIComponent(product.id)}`} className={styles.ghostBtn} aria-label="ตรวจทานตัวอย่างลิงก์แชร์">
                    <Icon name="share" />
                    ตัวอย่างลิงก์
                  </Link>
                  {product.productType === 'EBOOK' || product.productType === 'PHYSICAL_BOOK' ? (
                    <Link href={`/preview/${product.id}`} className={styles.ghostBtn} aria-label="ดูตัวอย่างฉบับเต็ม">
                      <Icon name="eye" />
                      ดูตัวอย่าง
                    </Link>
                  ) : null}
                  {product.productType === 'ELEARNING_COURSE' || product.productType === 'LIVE_CLASS' ? (
                    <Link href={`/reader/${product.id}`} className={styles.ghostBtn} aria-label="เข้าอ่านหรือเรียน">
                      <Icon name="book" />
                      เข้าเรียน
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className={styles.buyBox} data-testid="pdp-buy-box">
                <div className={styles.badgeRow}>
                  <span className={styles.badge + ' ' + styles['badge--brand']}>{productTypeLabel(product.productType)}</span>
                  {product.isBestseller ? <span className={styles.badge + ' ' + styles['badge--gold']}>ขายดี</span> : null}
                  <span className={styles.badge}>ขายแล้ว {product.soldCount} ชิ้น</span>
                </div>

                <h1 id="pdp-title" className={styles.title}>{product.title}</h1>
                <p className={styles.seller}>โดย {product.sellerName}</p>

                <div className={styles.priceRow} data-testid="pdp-price">
                  <span className={styles.price}>{formatBaht(effectivePrice(product))}</span>
                  {product.discountPrice !== null && product.discountPrice < product.price ? (
                    <span className={styles.priceOld}>{formatBaht(product.price)}</span>
                  ) : null}
                </div>

                <div className={styles.ratingRow}>
                  <span>★ {product.rating.toFixed(1)}</span>
                  <span>·</span>
                  <span>ผู้ขาย: {product.sellerName}</span>
                </div>

                {product.productType === 'PHYSICAL_BOOK' && product.physicalDetail ? (
                  <div className={styles.stock}>
                    คงเหลือ {product.physicalDetail.stockQty} ชิ้น · ISBN {product.physicalDetail.isbn ?? '-'} · น้ำหนัก {product.physicalDetail.weightGrams} กรัม · จัดส่ง 2–4 วันทำการ
                  </div>
                ) : (
                  <div className={styles.stock}>
                    เข้าถึงดิจิทัลทันทีหลังชำระเงินเคลียร์ตามเงื่อนไขสินค้า
                  </div>
                )}

                {product.ebookDetail ? (
                  <div className={styles.specs}>
                    <span>จำนวนหน้าทั้งหมด {product.ebookDetail.totalPages} หน้า</span>
                    <span>ตัวอย่างฟรี {product.ebookDetail.previewPages} หน้า</span>
                  </div>
                ) : null}

                {product.courseDetail ? (
                  <div className={styles.specs}>
                    <span>รวม {product.courseDetail.totalLessons} บทเรียน</span>
                    <span>รวมเวลา {product.courseDetail.totalHours} ชั่วโมง</span>
                  </div>
                ) : null}

                <div className={styles.ctaRow} data-testid="pdp-cta">
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={handleAddToCart}
                    disabled={adding}
                    aria-label="หยิบใส่ตะกร้า"
                  >
                    {adding ? 'กำลังเพิ่ม...' : 'เพิ่มลงตะกร้า'}
                  </button>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={handleBuyNow}
                    disabled={buying}
                    aria-label="ซื้อทันที"
                  >
                    {buying ? 'กำลังดำเนินการ...' : `ซื้อทันที · ${formatBaht(effectivePrice(product))}`}
                  </button>
                </div>

                {notice ? <p role="status" aria-live="polite" className={styles.notice}>{notice}</p> : null}

                {props.shareSlot ? <div className={styles.mediaActions}>{props.shareSlot}</div> : null}

                <div className={styles.trustLinks}>
                  <Link href={`/group-buy/${encodeURIComponent(product.id)}`}>รวมกลุ่มซื้อ</Link>
                  <Link href="/consent">PDPA / ความยินยอม</Link>
                  <Link href="/support">ช่วยเหลือ</Link>
                  <Link href="/dispute">ข้อพิพาท</Link>
                  <Link href="/recommendations">สินค้าแนะนำ</Link>
                </div>
              </div>
            </section>

            <section className={styles.contentSection} aria-labelledby="pdp-details-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Product Details</p>
                  <h2 id="pdp-details-title" className={styles.sectionTitle}>รายละเอียดสินค้า</h2>
                </div>
              </div>

              <div className={styles.tabs} role="tablist" aria-label="แท็บข้อมูลสินค้า">
                <button
                  type="button"
                  role="tab"
                  id="pdp-tab-overview"
                  aria-controls="pdp-panel-overview"
                  aria-selected={activeTab === 'overview'}
                  data-active={activeTab === 'overview'}
                  className={styles.tab}
                  onClick={() => setActiveTab('overview')}
                >
                  รายละเอียด
                </button>
                {product.courseDetail ? (
                  <button
                    type="button"
                    role="tab"
                    id="pdp-tab-curriculum"
                    aria-controls="pdp-panel-curriculum"
                    aria-selected={activeTab === 'curriculum'}
                    data-active={activeTab === 'curriculum'}
                    className={styles.tab}
                    onClick={() => setActiveTab('curriculum')}
                  >
                    เนื้อหาคอร์ส ({product.courseDetail.totalLessons} บท)
                  </button>
                ) : null}
              </div>

              {activeTab === 'overview' ? (
                <div role="tabpanel" id="pdp-panel-overview" aria-labelledby="pdp-tab-overview" className={styles.panel}>
                  <p>{product.description}</p>
                  <p>ราคาและสต็อกอ้างอิงจากระบบจริง (SSOT) ไม่มีการคำนวณส่วนลดบน Client</p>
                </div>
              ) : (
                <div role="tabpanel" id="pdp-panel-curriculum" aria-labelledby="pdp-tab-curriculum" className={styles.curriculumList}>
                  {product.courseDetail?.sections.map((s, idx) => (
                    <div key={s.id} className={styles.curriculumSection}>
                      <p className={styles.curriculumSectionTitle}>ส่วนที่ {idx + 1}: {s.title}</p>
                      {s.lessons.map((l) => (
                        <div key={l.id} className={styles.lessonRow}>
                          <span>
                            {l.isPreview ? <span aria-hidden="true">▶ </span> : null}
                            {l.title}
                          </span>
                          <span>{Math.floor(l.durationSec / 60)} นาที</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className={styles.contentSection} aria-labelledby="pdp-trust-title">
              <div className={styles.sectionHead}>
                <div>
                  <p className={styles.sectionEyebrow}>Trust &amp; Support</p>
                  <h2 id="pdp-trust-title" className={styles.sectionTitle}>เงื่อนไขและช่องทางช่วยเหลือ</h2>
                </div>
              </div>
              <div className={styles.panel}>
                <p>ราคา/สต็อก/สิทธิ์เข้าถึงอ้างอิงจากระบบจริง (SSOT) และปลดล็อกสิทธิ์ดิจิทัลหลังคำสั่งซื้อเคลียร์ตามเงื่อนไขระบบ</p>
                <p>เงื่อนไขการคืนเงิน/การรับประกันเป็นไปตามประเภทสินค้าและนโยบายของร้าน/ผู้สร้างที่แสดงในระบบ</p>
                <p>ตรวจสอบใบรับรองได้ที่ <Link href="/verify/certificate/sample-certificate">/verify/certificate/[certificateNo]</Link> (เมื่อมีเลขใบรับรอง)</p>
                <p>หากพบปัญหาการสั่งซื้อหรือการเข้าถึงเนื้อหา สามารถติดต่อได้ที่ <Link href="/support">/support</Link> หรือ <Link href="/dispute">/dispute</Link></p>
              </div>
            </section>

            <section className={styles.recommendStrip} aria-labelledby="pdp-recommend-title">
              <h2 id="pdp-recommend-title" className={styles.sectionTitle}>สินค้าแนะนำ</h2>
              <Link href="/recommendations" className={styles.recommendCard}>
                <span>ดูสินค้าแนะนำสำหรับคุณ</span>
                <span aria-hidden="true">→</span>
              </Link>
              <Link href="/catalog" className={styles.recommendCard}>
                <span>กลับไปแคตตาล็อกทั้งหมด</span>
                <span aria-hidden="true">→</span>
              </Link>
            </section>
          </>
        ) : null}

        {uiState === 'SUCCESS' && !product ? (
          <div className={styles.stateCard} role="alert">
            <div className={styles.stateIcon} data-tone="error"><Icon name="error" /></div>
            <h2 className={styles.stateTitle}>ไม่พบข้อมูลสินค้า</h2>
            <p className={styles.stateText}>สินค้าอาจถูกปิดการขายหรือไม่พร้อมใช้งาน</p>
            <div className={styles.stateActions}>
              <button type="button" className={styles.primaryBtn} onClick={handleRetry}>ลองใหม่</button>
              <Link href="/storefront" className={styles.ghostBtn}>กลับหน้าร้าน</Link>
            </div>
          </div>
        ) : null}
      </main>

      {uiState === 'SUCCESS' && product ? (
        <div className={styles.stickyBar} aria-label="แถบซื้อสินค้า">
          <button type="button" className={styles.ghostBtn} onClick={openPreview} disabled={!showPreview} aria-label="ดูตัวอย่าง">
            <Icon name="eye" />
          </button>
          <button type="button" className={styles.ghostBtn} onClick={handleAddToCart} disabled={adding} aria-label="เพิ่มลงตะกร้า">
            {adding ? '...' : '🛒'}
          </button>
          <button type="button" className={styles.primaryBtn} onClick={handleBuyNow} disabled={buying} aria-label="ซื้อทันที">
            {buying ? 'กำลัง...' : `ซื้อทันที · ${formatBaht(effectivePrice(product))}`}
          </button>
        </div>
      ) : null}

      <PreviewModal
        open={preview !== null}
        kind={preview ?? 'EBOOK_SAMPLE'}
        title={product?.title ?? 'ตัวอย่างสินค้า'}
        assetUrl={props.previewAssetUrl ?? null}
        onClose={() => setPreview(null)}
      />
    </div>
  );
}

export default ProductDetailPage;
