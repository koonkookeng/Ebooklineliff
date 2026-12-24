'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRecommendations } from '../../hooks/useRecommendations';
import { recApi, type RecItem } from '../../lib/recommendation/recommendation-client';
import styles from './recommendations.module.css';

type ReasonKey = 'FOR_YOU' | 'TRENDING' | 'CONTINUE' | 'BUNDLE' | 'AFFILIATE';

type ReasonChip = {
  key: ReasonKey;
  label: string;
  note: string;
  href?: string;
};

const REASON_CHIPS: ReasonChip[] = [
  { key: 'FOR_YOU', label: 'สำหรับคุณ', note: 'จัดลำดับจากสัญญาณการใช้งานและความสนใจของคุณ' },
  { key: 'TRENDING', label: 'มาแรงในระบบ', note: 'รายการยอดนิยมที่กำลังได้รับความสนใจใน Tenant นี้' },
  { key: 'CONTINUE', label: 'เรียนต่อจากคลัง', note: 'กลับไปต่อยอดจากคอร์สและหนังสือที่คุณมีอยู่', href: '/library' },
  { key: 'BUNDLE', label: 'ชุดคู่คุ้มค่า', note: 'ดูแคมเปญและข้อเสนอที่จับคู่แล้ว', href: '/campaigns' },
  { key: 'AFFILIATE', label: 'คุ้มค่าสำหรับสายแชร์', note: 'เครื่องมือและลิงก์สำหรับผู้แนะนำ', href: '/affiliate' },
];

const QUICK_LINKS = [
  { href: '/storefront', label: 'หน้าร้าน' },
  { href: '/search', label: 'ค้นหา' },
  { href: '/flash-sale', label: 'แฟลชเซลล์' },
  { href: '/campaigns', label: 'แคมเปญ' },
  { href: '/cart', label: 'ตะกร้า' },
];

function formatPrice(value: number): string {
  return `฿${value.toLocaleString('th-TH')}`;
}

function productTypeLabel(type: string): string {
  const map: Record<string, string> = {
    DIGITAL: 'ดิจิทัล',
    PHYSICAL: 'กายภาพ',
    HYBRID: 'ไฮบริด',
    COURSE: 'คอร์ส',
    EBOOK: 'อีบุ๊ก',
    BOOK: 'หนังสือ',
  };
  return map[type.toUpperCase()] ?? type;
}

function StarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 16.9 6.2 20l1.1-6.6L2.6 8.8l6.5-.9L12 2z" fill="currentColor" />
    </svg>
  );
}

function CompassIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M15.2 8.8l-1.8 4.4-4.4 1.8 1.8-4.4 4.4-1.8z" fill="currentColor" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 12l2 2 4-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 5h2l1.2 9h10.4L18 8H7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="18" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="18" r="1.2" fill="currentColor" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 16l4.2 4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14 5h5v5M19 5l-8 8M10 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function SkeletonGrid() {
  return (
    <div className={styles.skeletonGrid} aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={styles.skeletonCard}>
          <div className={styles.skeletonMedia} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLineShort} />
          <div className={styles.skeletonLine} />
        </div>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === 'SUCCESS' ? 'ok' : status === 'ERROR' ? 'error' : status === 'LOADING' || status === 'LIFF_INIT' ? 'warn' : 'idle';
  const labelMap: Record<string, string> = {
    LIFF_INIT: 'กำลังเตรียม LIFF',
    IDLE: 'พร้อมแสดงผล',
    LOADING: 'กำลังโหลดคำแนะนำ',
    SUCCESS: 'โหลดสำเร็จ',
    ERROR: 'เกิดข้อผิดพลาด',
  };
  return <span className={styles.statusPill} data-tone={tone}>{labelMap[status] ?? status}</span>;
}

function ReasonBadge({ text }: { text: string }) {
  return (
    <span className={styles.reasonBadge}>
      <span className={styles.reasonDot} aria-hidden="true" />
      {text}
    </span>
  );
}
export function RecommendationsExperience({ tenant = 'default' }: { tenant?: string }) {
  const { status, items, slateTitle, error, track, feedback, retry } = useRecommendations(tenant, 6);
  const [mode, setMode] = useState<ReasonKey>('FOR_YOU');
  const [trendingItems, setTrendingItems] = useState<RecItem[]>([]);
  const [trendingStatus, setTrendingStatus] = useState<'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [dismissed, setDismissed] = useState<Record<string, true>>({});

  useEffect(() => {
    if (mode !== 'TRENDING') return;
    let alive = true;
    setTrendingStatus('LOADING');
    recApi(tenant)
      .trending(6)
      .then((res) => {
        if (!alive) return;
        setTrendingItems((res.items ?? []).slice(0, 6));
        setTrendingStatus('SUCCESS');
      })
      .catch(() => {
        if (!alive) return;
        setTrendingStatus('ERROR');
      });
    return () => {
      alive = false;
    };
  }, [mode, tenant]);

  const activeItems = mode === 'TRENDING' ? trendingItems : items;
  const activeStatus = mode === 'TRENDING' ? trendingStatus : status;
  const visibleItems = useMemo(() => activeItems.filter((it) => !dismissed[it.productId]), [activeItems, dismissed]);
  const activeTitle = mode === 'TRENDING' ? 'มาแรงในระบบตอนนี้' : slateTitle;
  const activeNote =
    REASON_CHIPS.find((c) => c.key === mode)?.note ?? 'คำแนะนำที่คัดมาให้เหมาะกับคุณ';

  const onOpen = useCallback(
    (item: RecItem) => {
      track({ productId: item.productId, eventType: 'ITEM_VIEW', metadata: { source: 'recommendations_page', mode } });
      feedback(item.productId, 'click');
    },
    [feedback, track, mode],
  );

  const onDismiss = useCallback(
    (item: RecItem) => {
      setDismissed((prev) => ({ ...prev, [item.productId]: true }));
      track({ productId: item.productId, eventType: 'ITEM_DISMISS', metadata: { source: 'recommendations_page', mode } });
    },
    [track, mode],
  );

  const onReset = useCallback(() => {
    setDismissed({});
    if (mode === 'TRENDING') {
      setTrendingStatus('IDLE');
      setMode('FOR_YOU');
    }
    retry();
  }, [mode, retry]);

  const showSkeleton = activeStatus === 'LIFF_INIT' || activeStatus === 'LOADING';
  const showError = activeStatus === 'ERROR' && visibleItems.length === 0;
  const showEmpty = !showSkeleton && !showError && visibleItems.length === 0;

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#recommendations-main">ข้ามไปยังเนื้อหาหลัก</a>

      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <div className={styles.brandBlock}>
            <span className={styles.brandMark} aria-hidden="true">
              <CompassIcon />
            </span>
            <div className={styles.brandText}>
              <span className={styles.eyebrow}>SOVEREIGN APEX DISCOVERY</span>
              <span className={styles.brandTitle}>คำแนะนำเฉพาะคุณ</span>
            </div>
          </div>

          <div className={styles.topbarActions}>
            <Link className={styles.iconAction} href="/search" aria-label="ไปหน้าค้นหา">
              <SearchIcon />
              <span>ค้นหา</span>
            </Link>
            <Link className={styles.iconAction} href="/cart" aria-label="ไปหน้าตะกร้า">
              <CartIcon />
              <span>ตะกร้า</span>
            </Link>
          </div>
        </div>

        <nav className={styles.quickNav} aria-label="ลิงก์ด่วน">
          {QUICK_LINKS.map((link) => (
            <Link key={link.href} className={styles.quickLink} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </header>

      <main id="recommendations-main" className={styles.main} tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="recommendations-title">
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>PERSONALIZED RECOMMENDATIONS</p>
            <h1 id="recommendations-title" className={styles.title}>ค้นพบสิ่งที่เหมาะกับคุณ</h1>
            <p className={styles.lead}>
              คัดสรรสินค้า คอร์ส และเนื้อหาจากสัญญาณจริงของระบบ พร้อมเหตุผลที่แนะนำอย่างโปร่งใส
              และควบคุมได้ตามความยินยอมของคุณ
            </p>
            <div className={styles.heroMeta}>
              <StatusPill status={activeStatus} />
              <span className={styles.metaNote}>
                <ShieldIcon />
                เคารพ PDPA: หากปิด AI Personalization ระบบจะสลับเป็นรายการยอดนิยมอัตโนมัติ
              </span>
            </div>
          </div>

          <aside className={styles.heroPanel} aria-label="การตั้งค่าความเป็นส่วนตัวและบริบท">
            <div className={styles.panelCard}>
              <p className={styles.panelLabel}>ความเป็นส่วนตัว</p>
              <p className={styles.panelTitle}>ควบคุมการแนะนำได้</p>
              <p className={styles.panelText}>
                ตรวจสอบความยินยอมการใช้งานข้อมูลเพื่อการแนะนำ และรีเซ็ตคำแนะนำได้ทุกเมื่อ
              </p>
              <div className={styles.panelActions}>
                <Link className={styles.secondaryButton} href="/consent">ตั้งค่าความยินยอม</Link>
                <button type="button" className={styles.ghostButton} onClick={onReset}>
                  รีเซ็ตคำแนะนำ
                </button>
              </div>
            </div>
          </aside>
        </section>

        <section className={styles.reasonSection} aria-label="เลือกบริบทคำแนะนำ">
          <div className={styles.sectionHead}>
            <div>
              <p className={styles.sectionKicker}>บริบทการแนะนำ</p>
              <h2 className={styles.sectionTitle}>เลือกมุมมองที่ต้องการ</h2>
            </div>
            <p className={styles.sectionNote}>{activeNote}</p>
          </div>

          <div className={styles.chipRow}>
            {REASON_CHIPS.map((chip) => {
              const selected = mode === chip.key;
              if (chip.href) {
                return (
                  <Link key={chip.key} href={chip.href} className={styles.chip} data-selected={selected ? 'true' : 'false'}>
                    {chip.label}
                  </Link>
                );
              }
              return (
                <button
                  key={chip.key}
                  type="button"
                  className={styles.chip}
                  data-selected={selected ? 'true' : 'false'}
                  aria-pressed={selected}
                  onClick={() => setMode(chip.key)}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.contentSection} aria-labelledby="slate-title">
          <div className={styles.sectionHead}>
            <div className={styles.sectionTitleWrap}>
              <span className={styles.sectionIcon} aria-hidden="true"><StarIcon /></span>
              <div>
                <p className={styles.sectionKicker}>รายการแนะนำ</p>
                <h2 id="slate-title" className={styles.sectionTitle}>{activeTitle}</h2>
              </div>
            </div>
            <div className={styles.sectionMeta}>
              <span className={styles.countBadge}>{visibleItems.length} รายการ</span>
              <span className={styles.sourceBadge}>ข้อมูลจากระบบแนะนำจริง</span>
            </div>
          </div>

          {showSkeleton ? <SkeletonGrid /> : null}

          {showError ? (
            <div className={styles.stateCard} role="alert">
              <p className={styles.stateEyebrow}>ไม่สามารถโหลดคำแนะนำได้</p>
              <h3 className={styles.stateTitle}>ลองใหม่อีกครั้ง</h3>
              <p className={styles.stateText}>{error ?? 'ระบบไม่สามารถดึงรายการแนะนำได้ในขณะนี้'}</p>
              <div className={styles.stateActions}>
                <button type="button" className={styles.primaryButton} onClick={retry}>ลองใหม่</button>
                <Link className={styles.secondaryButton} href="/storefront">กลับหน้าร้าน</Link>
              </div>
            </div>
          ) : null}

          {showEmpty ? (
            <div className={styles.stateCard}>
              <p className={styles.stateEyebrow}>ยังไม่มีรายการที่จะแสดง</p>
              <h3 className={styles.stateTitle}>เริ่มสำรวจจากหมวดที่คุณสนใจ</h3>
              <p className={styles.stateText}>
                ลองรีเซ็ตคำแนะนำ หรือเลือกดูสินค้าและคอร์สจากหน้าร้าน ค้นหา หรือแคมเปญที่กำลังเปิดอยู่
              </p>
              <div className={styles.stateActions}>
                <button type="button" className={styles.primaryButton} onClick={onReset}>รีเซ็ตคำแนะนำ</button>
                <Link className={styles.secondaryButton} href="/catalog">ไปแค็ตตาล็อก</Link>
                <Link className={styles.secondaryButton} href="/flash-sale">ดูแฟลชเซลล์</Link>
              </div>
            </div>
          ) : null}
          {!showSkeleton && !showError && visibleItems.length > 0 ? (
            <div className={styles.grid}>
              {visibleItems.map((item) => (
                <article key={item.productId} className={styles.card}>
                  <div className={styles.cardMedia}>
                    {item.coverImageUrl ? (
                      <img
                        src={item.coverImageUrl}
                        alt={item.title}
                        loading="lazy"
                        className={styles.cardImage}
                      />
                    ) : (
                      <div className={styles.cardImageFallback} aria-hidden="true">
                        <StarIcon />
                      </div>
                    )}
                    <span className={styles.matchBadge}>{item.matchScore}% Match</span>
                    <span className={styles.typeBadge}>{productTypeLabel(item.productType)}</span>
                  </div>

                  <div className={styles.cardBody}>
                    <ReasonBadge text={item.reasonText || 'แนะนำจากพฤติกรรมและความสนใจของคุณ'} />
                    <h3 className={styles.cardTitle}>{item.title}</h3>

                    <div className={styles.priceRow}>
                      <span className={styles.price}>{formatPrice(item.price)}</span>
                      {item.discountPrice != null ? (
                        <span className={styles.discountPrice}>{formatPrice(item.discountPrice)}</span>
                      ) : null}
                    </div>

                    <p className={styles.cardMeta}>
                      เหตุผล: {item.reasonType || 'PERSONALIZED'} · อัลกอริทึม: {item.algorithmUsed || 'recommendation'}
                    </p>

                    <div className={styles.cardActions}>
                      <Link
                        className={styles.primaryButton}
                        href={`/pdp/${encodeURIComponent(item.productId)}`}
                        onClick={() => onOpen(item)}
                      >
                        ดูรายละเอียด
                      </Link>
                      <Link
                        className={styles.secondaryButton}
                        href={`/preview/${encodeURIComponent(item.productId)}`}
                        onClick={() => onOpen(item)}
                      >
                        ดูตัวอย่าง
                      </Link>
                    </div>

                    <div className={styles.cardFooter}>
                      <Link className={styles.textAction} href={`/share?productId=${encodeURIComponent(item.productId)}`} onClick={() => onOpen(item)}>
                        แชร์ลิงก์ <ExternalIcon />
                      </Link>
                      <button type="button" className={styles.textActionMuted} onClick={() => onDismiss(item)}>
                        ไม่สนใจรายการนี้
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </section>
        <section className={styles.contextGrid} aria-label="บริบทเพิ่มเติม">
          <article className={styles.contextCard}>
            <p className={styles.panelLabel}>ต่อยอดการเลือกซื้อ</p>
            <h2 className={styles.contextTitle}>เส้นทางที่เกี่ยวข้อง</h2>
            <p className={styles.contextText}>
              เปรียบเทียบรายละเอียดสินค้า ดูตัวอย่างก่อนซื้อ หรือกลับไปเลือกต่อจากหน้าร้านและแคมเปญที่เปิดอยู่
            </p>
            <div className={styles.contextLinks}>
              <Link className={styles.contextLink} href="/storefront">หน้าร้านหลัก</Link>
              <Link className={styles.contextLink} href="/catalog">แค็ตตาล็อก</Link>
              <Link className={styles.contextLink} href="/flash-sale">แฟลชเซลล์</Link>
              <Link className={styles.contextLink} href="/campaigns">แคมเปญ/Group Buy</Link>
            </div>
          </article>

          <article className={styles.contextCard}>
            <p className={styles.panelLabel}>ความโปร่งใส</p>
            <h2 className={styles.contextTitle}>ทำไมคุณเห็นรายการเหล่านี้</h2>
            <ul className={styles.trustList}>
              <li>เหตุผลแนะนำและคะแนนความเกี่ยวข้องมาจากข้อมูลที่ระบบส่งกลับ</li>
              <li>ราคา ประเภทสินค้า และป้ายแสดงผลอ้างอิงจากข้อมูลสินค้าในระบบ</li>
              <li>การซ่อนรายการเป็นการส่งสัญญาณแบบไม่บล็อกการใช้งาน และรีเซ็ตได้ทันที</li>
              <li>ลิงก์แนะนำ/แชร์คง Attribution ตามกติกาเซิร์ฟเวอร์ โดยไม่คำนวณ CV/PV บนหน้าเว็บ</li>
            </ul>
          </article>

          <article className={styles.contextCard}>
            <p className={styles.panelLabel}>ต้องการความช่วยเหลือ</p>
            <h2 className={styles.contextTitle}>ปรับหรือแจ้งปัญหาได้</h2>
            <p className={styles.contextText}>
              หากคำแนะนำไม่ตรงกับคุณ สามารถรีเซ็ตคำแนะนำ ปรับความยินยอม PDPA หรือแจ้งทีมซัพพอร์ตได้
            </p>
            <div className={styles.contextLinks}>
              <Link className={styles.contextLink} href="/consent">ตั้งค่า PDPA</Link>
              <Link className={styles.contextLink} href="/support">ติดต่อซัพพอร์ต</Link>
              <Link className={styles.contextLink} href="/search">ค้นหาด้วยตัวเอง</Link>
            </div>
          </article>
        </section>
      </main>

      <footer className={styles.footer}>
        <p>ข้อมูลคำแนะนำแสดงตามสถานะล่าสุดจากระบบ • ไม่คำนวณราคา/ส่วนลด/CV/PV บน Client</p>
        <p className={styles.footerLinks}>
          <Link href="/storefront">Storefront</Link>
          <span aria-hidden="true">·</span>
          <Link href="/consent">Consent</Link>
          <span aria-hidden="true">·</span>
          <Link href="/support">Support</Link>
        </p>
      </footer>
    </div>
  );
}
