'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { SmartCartItem } from '@repo/shared';
import { cartStore, useCartStore } from '../../stores/useCartStore';
import { SELLER_GROUP_LABELS, groupItemsBySeller, sellerTypeOf } from '../../lib/checkout-drift';
import styles from './cart.module.css';

function formatBaht(amount: number): string {
  return `฿${amount.toLocaleString('th-TH')}`;
}

function productTypeLabel(type: SmartCartItem['productType']): string {
  const map: Record<string, string> = {
    PHYSICAL_BOOK: 'หนังสือเล่มจริง',
    EBOOK: 'อีบุ๊ก',
    COURSE: 'คอร์สเรียน',
    BUNDLE: 'แพ็กเกจ',
    DIGITAL: 'ดิจิทัล',
  };
  return map[type] ?? type;
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 5h2l2.1 9.2a1 1 0 0 0 1 .8h7.9a1 1 0 0 0 1-.7L19 8H7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="18" r="1.3" fill="currentColor" />
      <circle cx="16.5" cy="18" r="1.3" fill="currentColor" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13 2 4 14h7l-1 8 10-12h-7l0-8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 7h11v8H3V7Zm11 3h3l2 2v3h-5v-5ZM7.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm9 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 20 6v5c0 5.25-3.4 8.74-8 10-4.6-1.26-8-4.75-8-10V6l8-3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="m9 12 2 2 4-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 22 20H2L12 3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 9v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="16" r="0.8" fill="currentColor" />
    </svg>
  );
}

function ItemRow({
  item,
  busy,
  onQty,
  onRemove,
}: {
  item: SmartCartItem;
  busy: boolean;
  onQty: (qty: number) => void;
  onRemove: () => void;
}) {
  const kind = item.itemCategory === 'DIGITAL' ? 'digital' : 'physical';
  return (
    <article className={styles.itemCard} aria-label={item.title}>
      <div className={styles.coverWrap}>
        {item.coverImageUrl ? (
          <img
            src={item.coverImageUrl}
            alt={item.title}
            loading="lazy"
            className={styles.cover}
          />
        ) : (
          <div className={styles.coverFallback}>ไม่มีภาพ</div>
        )}
      </div>
      <div className={styles.itemBody}>
        <div className={styles.itemTop}>
          <h3 className={styles.itemName}>{item.title}</h3>
          <p className={styles.itemPrice} data-kind={kind}>
            {formatBaht(item.unitPrice * item.quantity)}
          </p>
        </div>
        <div className={styles.itemMetaRow}>
          <span data-seller-type={sellerTypeOf((item as { sellerType?: unknown }).sellerType)}>
            <span className={styles.metaDot} aria-hidden="true" />
            กลุ่มผู้ขาย: {SELLER_GROUP_LABELS[sellerTypeOf((item as { sellerType?: unknown }).sellerType)]}
          </span>
          <span>
            <span className={styles.metaDot} aria-hidden="true" />
            ประเภท: {productTypeLabel(item.productType)}
          </span>
          <span>
            <span className={styles.metaDot} aria-hidden="true" />
            ราคาต่อชิ้น {formatBaht(item.unitPrice)}
          </span>
          {item.itemCategory === 'PHYSICAL' ? (
            <span>
              <span className={styles.metaDot} aria-hidden="true" />
              น้ำหนัก {item.weightGrams.toLocaleString('th-TH')} กรัม × {item.quantity}
            </span>
          ) : (
            <span>
              <span className={styles.metaDot} aria-hidden="true" />
              จัดส่งทันทีหลังชำระเงินยืนยัน
            </span>
          )}
        </div>
        <div className={styles.itemActions}>
          <div className={styles.qtyControl} aria-label={`ปรับจำนวน ${item.title}`}>
            <button
              type="button"
              className={styles.qtyBtn}
              aria-label={`ลดจำนวน ${item.title}`}
              disabled={busy || item.quantity <= 1}
              onClick={() => onQty(item.quantity - 1)}
            >
              −
            </button>
            <span className={styles.qtyValue} aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              className={styles.qtyBtn}
              aria-label={`เพิ่มจำนวน ${item.title}`}
              disabled={busy || item.quantity >= 99}
              onClick={() => onQty(item.quantity + 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className={styles.removeBtn}
            disabled={busy}
            onClick={onRemove}
            aria-label={`นำ ${item.title} ออกจากตะกร้า`}
          >
            นำออกจากตะกร้า
          </button>
        </div>
      </div>
    </article>
  );
}

function CartSkeleton() {
  return (
    <div className={styles.page}>
      <div className={styles.shell} aria-busy="true" aria-label="กำลังโหลดตะกร้า">
        <div className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <div className={`${styles.skel} ${styles.skelTitle}`} />
            <div className={`${styles.skel} ${styles.skelTitle}`} style={{ width: 'min(420px, 80%)', height: 14, marginTop: 12 }} />
          </div>
        </div>
        <div className={styles.workbench}>
          <div className={styles.mainCol}>
            <div className={styles.panel}>
              <div className={styles.panelBody}>
                <div className={styles.skeletonStack}>
                  <div className={`${styles.skel} ${styles.skelRow}`} />
                  <div className={`${styles.skel} ${styles.skelRow}`} />
                </div>
              </div>
            </div>
          </div>
          <div className={styles.rail}>
            <div className={`${styles.skel} ${styles.skelSummary}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

function CartContent() {
  const params = useSearchParams();
  const shippingAddressId = params.get('shippingAddressId') ?? undefined;
  const store = useCartStore();
  const {
    digitalItems,
    physicalItems,
    requiresShippingAddress,
    grandTotalAmount,
    uiState,
    error,
    digitalSubtotal,
    physicalSubtotal,
    estimatedShippingFee,
    appliedDiscountAmount,
    totalPhysicalWeightGrams,
  } = store;

  const [isOffline, setIsOffline] = useState<boolean>(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      void cartStore.refresh(shippingAddressId);
    };
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [shippingAddressId]);

  useEffect(() => {
    cartStore.hydrate();
    void cartStore.refresh(shippingAddressId);
  }, [shippingAddressId]);

  const digitalSellerGroups = groupItemsBySeller(
    digitalItems.map((item) => ({
      ...item,
      sellerType: sellerTypeOf((item as { sellerType?: unknown }).sellerType),
    })),
  );
  const physicalSellerGroups = groupItemsBySeller(
    physicalItems.map((item) => ({
      ...item,
      sellerType: sellerTypeOf((item as { sellerType?: unknown }).sellerType),
    })),
  );

  // Zero Stale Finance: offline cart never renders cached monetary numbers.
  if (isOffline) {
    return (
      <div className={styles.page} data-offline-fallback="true">
        <div className={styles.shell}>
          <main id="main-content" className={styles.mainCol} role="alert" aria-label="ออฟไลน์">
            <section className={styles.panel}>
              <div className={styles.panelBody}>
                <div className={styles.emptyState}>
                  <p className={styles.eyebrow}>OFFLINE</p>
                  <h1 className={styles.emptyTitle}>ไม่สามารถแสดงข้อมูลตะกร้าขณะออฟไลน์</h1>
                  <p className={styles.emptyText}>
                    ระบบไม่แสดงยอดเงินหรือรายการจากแคชระหว่างออฟไลน์ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง
                  </p>
                  <div className={styles.emptyActions}>
                    <button
                      type="button"
                      className={`${styles.inlineLink} ${styles.inlineLinkPrimary}`}
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.onLine) {
                          setIsOffline(false);
                          void store.refresh(shippingAddressId);
                        } else {
                          window.location.reload();
                        }
                      }}
                    >
                      ลองใหม่
                    </button>
                    <Link className={styles.inlineLink} href="/storefront">
                      กลับหน้าร้าน
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </main>
        </div>
      </div>
    );
  }

  // 5 states: LIFF_INIT | IDLE | LOADING | SUCCESS | ERROR
  const busy = uiState === 'LOADING' || uiState === 'LIFF_INIT';
  const itemCount = digitalItems.reduce((s, i) => s + i.quantity, 0) + physicalItems.reduce((s, i) => s + i.quantity, 0);
  const lineCount = digitalItems.length + physicalItems.length;
  const empty = lineCount === 0;
  const showInitialSkeleton = uiState === 'LIFF_INIT' || (uiState === 'LOADING' && empty);
  const showEmptyState = empty && (uiState === 'IDLE' || uiState === 'SUCCESS');

  if (showInitialSkeleton) {
    return <CartSkeleton />;
  }

  const goCheckout = () => {
    window.location.href = '/checkout';
  };

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              Sovereign Apex · Checkout Handoff
            </p>
            <h1 className={styles.title}>ตะกร้าสินค้า</h1>
            <p className={styles.subtitle}>
              ตรวจสอบรายการสินค้า แยกประเภทการจัดส่ง และยืนยันยอดสรุปจากระบบก่อนดำเนินการชำระเงิน
              ราคาทั้งหมดอ้างอิงจาก Server Quote เดิมของระบบ
            </p>
          </div>
          <div className={styles.topBarRight}>
            <span className={styles.badge} aria-label={`จำนวน ${lineCount} รายการ`}>
              <strong>{lineCount}</strong> รายการ
            </span>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>
              <strong>{itemCount}</strong> ชิ้น
            </span>
            <span className={`${styles.badge} ${styles.badgeGold}`}>Web / LINE LIFF</span>
            <Link className={styles.topLink} href="/storefront">
              กลับไปหน้าร้าน
            </Link>
          </div>
        </header>

        <div className={styles.workbench}>
          <main className={styles.mainCol} id="main-content" aria-label="รายการสินค้าในตะกร้า">
            {error ? (
              <div className={styles.alertError} role="alert">
                <p className={styles.alertMsg}>
                  <strong>ไม่สามารถซิงก์ตะกร้าได้</strong>
                  {error}
                </p>
                <button
                  type="button"
                  className={styles.retryBtn}
                  onClick={() => void store.refresh(shippingAddressId)}
                >
                  ลองใหม่
                </button>
              </div>
            ) : null}

            {showEmptyState ? (
              <section className={styles.panel} aria-labelledby="cart-empty-title">
                <div className={styles.panelBody}>
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon} aria-hidden="true">
                      <CartIcon />
                    </div>
                    <h2 id="cart-empty-title" className={styles.emptyTitle}>
                      ตะกร้าของคุณยังว่างอยู่
                    </h2>
                    <p className={styles.emptyText}>
                      เลือกสินค้าที่ใช่สำหรับคุณ แล้วกลับมตรวจสอบยอดและดำเนินการชำระเงินได้จากที่นี่
                      ระบบจะคำนวณยอดและค่าจัดส่งจากฝั่งเซิร์ฟเวอร์เมื่อมีรายการสินค้า
                    </p>
                    <div className={styles.emptyActions}>
                      <Link className={`${styles.inlineLink} ${styles.inlineLinkPrimary}`} href="/storefront">
                        ไปหน้าร้าน
                      </Link>
                      <Link className={styles.inlineLink} href="/recommendations">
                        ดูสินค้าแนะนำ
                      </Link>
                      <Link className={styles.inlineLink} href="/flash-sale">
                        ดู Flash Sale
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {empty && uiState === 'ERROR' ? (
              <section className={styles.panel} aria-labelledby="cart-retry-title">
                <div className={styles.panelBody}>
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon} aria-hidden="true">
                      <WarnIcon />
                    </div>
                    <h2 id="cart-retry-title" className={styles.emptyTitle}>
                      โหลดตะกร้าไม่สำเร็จ
                    </h2>
                    <p className={styles.emptyText}>
                      ระบบยังไม่สามารถดึงรายการตะกร้าจากเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง
                      หรือตรวจสอบการเชื่อมต่อแล้วกลับมาที่หน้านี้
                    </p>
                    <div className={styles.emptyActions}>
                      <button
                        type="button"
                        className={`${styles.inlineLink} ${styles.inlineLinkPrimary}`}
                        onClick={() => void store.refresh(shippingAddressId)}
                      >
                        ลองโหลดใหม่
                      </button>
                      <Link className={styles.inlineLink} href="/storefront">
                        กลับหน้าร้าน
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {!empty ? (
              <div className={styles.groupStack}>
                {digitalItems.length > 0 ? (
                  <section className={styles.panel} aria-labelledby="digital-group-title">
                    <div className={styles.panelHeader}>
                      <div>
                        <div className={styles.panelTitleRow}>
                          <span className={styles.panelIcon} aria-hidden="true">
                            <BoltIcon />
                          </span>
                          <div>
                            <h2 id="digital-group-title" className={styles.panelTitle}>
                              สินค้าดิจิทัล
                            </h2>
                            <p className={styles.panelSub}>เข้าถึงได้หลังยืนยันการชำระเงิน ไม่ต้องใช้ที่อยู่จัดส่ง</p>
                          </div>
                        </div>
                      </div>
                      <div className={styles.groupHead}>
                        <span className={styles.groupPill} data-kind="digital">
                          จัดส่งทันที 0 บาท
                        </span>
                      </div>
                    </div>
                    <div className={styles.panelBody}>
                      <div className={styles.groupBlock}>
                        {digitalSellerGroups.map((group) => (
                          <div
                            key={group.sellerType}
                            data-seller-group={group.sellerType}
                            aria-label={group.label}
                          >
                            <p className={styles.panelSub}>{group.label}</p>
                            {group.items.map((item) => (
                              <ItemRow
                                key={item.cartItemId}
                                item={item}
                                busy={busy}
                                onQty={(q) => void store.updateQty(item.cartItemId, q)}
                                onRemove={() => void store.remove(item.cartItemId)}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                ) : null}

                {physicalItems.length > 0 ? (
                  <section className={styles.panel} aria-labelledby="physical-group-title">
                    <div className={styles.panelHeader}>
                      <div>
                        <div className={styles.panelTitleRow}>
                          <span className={`${styles.panelIcon} ${styles.panelIconBlue}`} aria-hidden="true">
                            <TruckIcon />
                          </span>
                          <div>
                            <h2 id="physical-group-title" className={styles.panelTitle}>
                              สินค้าเล่มจริง / พัสดุ
                            </h2>
                            <p className={styles.panelSub}>
                              จัดส่งตามที่อยู่ ค่าจัดส่งและน้ำหนักรวมคำนวณจากระบบ
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className={styles.groupHead}>
                        <span className={styles.groupPill} data-kind="physical">
                          น้ำหนักรวม {totalPhysicalWeightGrams.toLocaleString('th-TH')} กรัม
                        </span>
                      </div>
                    </div>
                    <div className={styles.panelBody}>
                      <div className={styles.groupBlock}>
                        {physicalSellerGroups.map((group) => (
                          <div
                            key={group.sellerType}
                            data-seller-group={group.sellerType}
                            aria-label={group.label}
                          >
                            <p className={styles.panelSub}>{group.label}</p>
                            {group.items.map((item) => (
                              <ItemRow
                                key={item.cartItemId}
                                item={item}
                                busy={busy}
                                onQty={(q) => void store.updateQty(item.cartItemId, q)}
                                onRemove={() => void store.remove(item.cartItemId)}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                ) : null}
              </div>
            ) : null}
          </main>

          <aside className={styles.rail} aria-label="สรุปยอดคำสั่งซื้อ">
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleRow}>
                  <span className={`${styles.panelIcon} ${styles.panelIconGold}`} aria-hidden="true">
                    <ShieldIcon />
                  </span>
                  <div>
                    <h2 className={styles.panelTitle}>สรุปยอดจากระบบ</h2>
                    <p className={styles.panelSub}>ยอดสุทธิอ้างอิง Server Quote ล่าสุด</p>
                  </div>
                </div>
              </div>
              <div className={styles.summaryBody}>
                {requiresShippingAddress ? (
                  <div className={styles.notice} role="status">
                    <span className={styles.noticeIcon} aria-hidden="true">
                      <WarnIcon />
                    </span>
                    <span>คำสั่งซื้อนี้มีสินค้าจริง ระบบจะขอที่อยู่จัดส่งในขั้นตอนถัดไปก่อนชำระเงิน</span>
                  </div>
                ) : (
                  <div className={`${styles.notice} ${styles.noticeMuted}`} role="status">
                    <span className={styles.noticeIcon} aria-hidden="true">
                      <ShieldIcon />
                    </span>
                    <span>ไม่พบรายการที่ต้องจัดส่งทางกายภาพในตะกร้านี้</span>
                  </div>
                )}

                <div className={styles.summaryRows} aria-label="รายละเอียดยอด">
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>ยอดรวมสินค้าดิจิทัล</span>
                    <span className={styles.summaryValue}>{formatBaht(digitalSubtotal)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>ยอดรวมสินค้าจริง</span>
                    <span className={styles.summaryValue}>{formatBaht(physicalSubtotal)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>ส่วนลด (จากระบบ)</span>
                    <span className={styles.summaryValue}>
                      {appliedDiscountAmount > 0 ? `- ${formatBaht(appliedDiscountAmount)}` : formatBaht(0)}
                    </span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>ค่าจัดส่งโดยประมาณ (รวมภาษี/WHT)</span>
                    <span className={styles.summaryValue + (estimatedShippingFee === 0 ? ` ${styles.summaryValueDim}` : '')}>
                      {estimatedShippingFee === 0 ? 'รอคำนวณ / ไม่มี' : formatBaht(estimatedShippingFee)}
                    </span>
                  </div>
                </div>

                <div className={styles.summaryDivider} aria-hidden="true" />
                <div className={styles.totalRow}>
                  <span className={styles.totalLabel}>ราคารวมสุทธิ</span>
                  <span className={styles.totalValue}>{formatBaht(grandTotalAmount)}</span>
                </div>

                <ul className={styles.policyList}>
                  <li>ยอดสุทธิ ส่วนลด ค่าจัดส่ง/ภาษี/WHT ถูกคำนวณจากระบบฝั่งเซิร์ฟเวอร์ (SSOT)</li>
                  <li>ขั้นตอนชำระเงินรองรับการตรวจสลิป และมีกรอบความคลาดเคลื่อนตามนโยบาย HR-06 (±5%) ในหน้า <Link href="/checkout/slip-upload" style={{ color: 'inherit' }}>/checkout/slip-upload</Link></li>
                  <li>หากราคา/สต็อก/สถานะเปลี่ยน หรือรายการถูกระงับ (409/Moderation) ระบบจะแจ้งให้ยืนยันก่อนดำเนินการต่อ</li>
                  <li>คง Attribution (enroller/campaign) จากระบบโดยไม่ทับข้อมูลแคมเปญเดิม</li>
                </ul>

                <div className={styles.ctaStack}>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={busy || empty}
                    onClick={goCheckout}
                  >
                    {busy ? 'กำลังซิงก์ตะกร้า...' : 'ดำเนินการชำระเงิน'}
                  </button>
                  <Link className={styles.secondaryBtn} href="/catalog">
                    เลือกซื้อสินค้าต่อ
                  </Link>
                </div>

                <p className={styles.secureNote}>
                  การดำเนินการต่อจะยึดเงื่อนไขความยินยอมและนโยบายล่าสุดของระบบ ·{' '}
                  <Link href="/consent" style={{ color: 'inherit' }}>ความยินยอม</Link>
                  {' · '}
                  <Link href="/support" style={{ color: 'inherit' }}>ช่วยเหลือ</Link>
                  {' · '}
                  <Link href="/dispute" style={{ color: 'inherit' }}>ข้อพิพาท</Link>
                  {' · '}
                  <Link href="/group-buy/active" style={{ color: 'inherit' }}>รวมกลุ่มซื้อ</Link>
                </p>

                <div className={styles.trustRow} aria-label="ข้อมูลความปลอดภัย">
                  <span className={styles.trustItem}><ShieldIcon /> ราคาอ้างอิงจากเซิร์ฟเวอร์</span>
                  <span className={styles.trustItem}><ShieldIcon /> ไม่เปิดเผยข้อมูลลับในหน้านี้</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {!empty ? (
        <div className={styles.mobileBar} aria-label="แถบดำเนินการชำระเงิน">
          <div className={styles.mobileBarInner}>
            <div className={styles.mobileTotal}>
              <span className={styles.mobileTotalLabel}>ยอดรวมสุทธิ</span>
              <span className={styles.mobileTotalValue}>{formatBaht(grandTotalAmount)}</span>
            </div>
            <button
              type="button"
              className={styles.mobileCheckoutBtn}
              disabled={busy || empty}
              onClick={goCheckout}
            >
              {busy ? 'กำลังซิงก์...' : 'ชำระเงิน'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CartPageClient() {
  return (
    <Suspense fallback={<div className={styles.page}><CartSkeleton /></div>}>
      <CartContent />
    </Suspense>
  );
}

export default CartPageClient;
