'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { HybridCartSplitSummary } from '@repo/shared';
import { fetchSmartCart } from '../../lib/cart';
import { createSmartOrder, type CreateOrderPayload } from '../../lib/checkout';
import { PromptPayQRWidget } from './PromptPayQRWidget';
import styles from './checkout.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function formatBaht(value: number): string {
  return `฿${value.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function Crest() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
        <path d="M8.5 12l2.4 2.4 4.6-5" />
      </svg>
    </span>
  );
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="17" cy="20" r="1.5" />
      <path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.7L20 7H7" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l7 3.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5L12 2z" />
      <path d="m9 12 2 2 4-5" />
    </svg>
  );
}

function QrIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM17 17h4v4h-4zM21 14v1M14 21h1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 4 4 10-10" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.errorIcon}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function EmptyCartIcon() {
  return (
    <span className={styles.emptyIcon} aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="20" r="1.5" />
        <circle cx="17" cy="20" r="1.5" />
        <path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.7L20 7H7" />
      </svg>
    </span>
  );
}

function Stepper({ activeIndex }: { activeIndex: number }) {
  const steps = [
    { no: '1', title: 'ตรวจสอบรายการ', sub: 'Review cart & quote' },
    { no: '2', title: 'ยืนยันและชำระเงิน', sub: 'Confirm & pay' },
    { no: '3', title: 'ปลดล็อกสิทธิ์', sub: 'Access unlocked' },
  ];
  return (
    <ol className={styles.stepper} aria-label="ขั้นตอนการชำระเงิน">
      {steps.map((s, i) => (
        <li key={s.no} className={styles.step} data-active={i === activeIndex} data-done={i < activeIndex}>
          <span className={styles.stepNo} aria-hidden="true">{i < activeIndex ? '✓' : s.no}</span>
          <span className={styles.stepText}>
            <strong>{s.title}</strong>
            <span>{s.sub}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function CheckoutInner() {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? '';
  const [cart, setCart] = useState<HybridCartSplitSummary | null>(null);
  const [order, setOrder] = useState<CreateOrderPayload | null>(null);
  const [uiState, setUiState] = useState<UiState>('LIFF_INIT');
  const [error, setError] = useState<string | null>(null);

  const loadCart = useCallback(async () => {
    setUiState('LIFF_INIT');
    setError(null);
    try {
      const data = await fetchSmartCart();
      setCart(data);
      setUiState('IDLE');
    } catch (e) {
      setError((e as Error).message);
      setUiState('ERROR');
    }
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const data = await fetchSmartCart();
        if (live) {
          setCart(data);
          setUiState('IDLE');
        }
      } catch (e) {
        if (live) {
          setError((e as Error).message);
          setUiState('ERROR');
        }
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const confirm = useCallback(async () => {
    if (!cart || !tenantId) {
      setError('ข้อมูลตะกร้าหรือร้านค้าไม่ครบถ้วน');
      setUiState('ERROR');
      return;
    }
    setUiState('LOADING');
    setError(null);
    try {
      const items = [...cart.digitalItems, ...cart.physicalItems].map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      }));
      const payload = await createSmartOrder({ tenantId, items });
      setOrder(payload);
      setUiState('SUCCESS');
    } catch (e) {
      setError((e as Error).message);
      setUiState('ERROR');
    }
  }, [cart, tenantId]);

  const retry = useCallback(() => {
    if (!cart) {
      void loadCart();
      return;
    }
    setError(null);
    setUiState('IDLE');
  }, [cart, loadCart]);

  const allItems = useMemo(() => {
    if (!cart) return [];
    return [...cart.digitalItems, ...cart.physicalItems];
  }, [cart]);

  const isEmpty = !!cart && cart.grandTotalAmount <= 0 && allItems.length === 0;
  const canConfirm = uiState !== 'LOADING' && !!cart && cart.grandTotalAmount > 0 && allItems.length > 0;
  const activeStep = uiState === 'SUCCESS' ? 2 : uiState === 'LOADING' ? 1 : 1;

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#checkout-main">ข้ามไปยังเนื้อหาหลัก</a>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.brandRow}>
            <Crest />
            <div>
              <a className={styles.brandName} href="/storefront">Sovereign Commerce</a>
              <div className={styles.brandMeta}>
                <span className={styles.region}>TH</span>
                <span className={styles.shellBadge}>Web Portal · Checkout</span>
              </div>
            </div>
          </div>
          <a className={styles.backLink} href="/cart">
            <span aria-hidden="true">←</span>
            กลับไปตะกร้า
          </a>
        </header>

        <main id="checkout-main" className={styles.main} aria-busy={uiState === 'LIFF_INIT' || uiState === 'LOADING'}>
          <div className={styles.pageHead}>
            <p className={styles.eyebrow}>
              <span aria-hidden="true">●</span>
              Secure checkout
            </p>
            <h1 className={styles.title}>ยืนยันคำสั่งซื้อ</h1>
            <p className={styles.lead}>
              ตรวจสอบรายการและยอดชำระจากระบบ จากนั้นยืนยันเพื่อสร้างคำสั่งซื้อและชำระผ่าน PromptPay QR ได้ทันที
            </p>
          </div>

          <Stepper activeIndex={uiState === 'SUCCESS' ? 2 : 0} />

          {uiState === 'LIFF_INIT' ? (
            <div className={styles.layout} aria-label="กำลังโหลดข้อมูลชำระเงิน">
              <div className={styles.mainCol}>
                <section className={styles.panel}>
                  <div className={styles.panelHead}>
                    <div>
                      <div className={`${styles.skeleton} ${styles.skTitle}`} />
                    </div>
                  </div>
                  <div className={styles.panelBody}>
                    <div className={styles.skStack}>
                      <div className={`${styles.skeleton} ${styles.skLine}`} />
                      <div className={`${styles.skeleton} ${styles.skLine}`} />
                      <div className={`${styles.skeleton} ${styles.skLineShort}`} />
                    </div>
                  </div>
                </section>
                <section className={styles.panel}>
                  <div className={styles.panelBody} style={{ paddingTop: 18 }}>
                    <div className={`${styles.skeleton} ${styles.skBlock}`} />
                  </div>
                </section>
              </div>
              <div className={styles.rail}>
                <section className={styles.panel}>
                  <div className={styles.panelBody} style={{ paddingTop: 18 }}>
                    <div className={styles.skStack}>
                      <div className={`${styles.skeleton} ${styles.skLine}`} />
                      <div className={`${styles.skeleton} ${styles.skLine}`} />
                      <div className={`${styles.skeleton} ${styles.skLine}`} />
                      <div className={`${styles.skeleton} ${styles.skBlockTall}`} />
                      <div className={`${styles.skeleton} ${styles.skBtn}`} />
                    </div>
                  </div>
                </section>
              </div>
            </div>
          ) : uiState === 'SUCCESS' && order ? (
            <div className={styles.successWrap}>
              <div className={styles.successHead}>
                <p className={styles.eyebrow}>
                  <span aria-hidden="true">●</span>
                  Order created
                </p>
                <h2 className={styles.panelTitle} style={{ fontSize: 20, marginTop: 4 }}>สร้างคำสั่งซื้อแล้ว</h2>
                <p className={styles.panelSub} style={{ marginTop: 8 }}>
                  สแกน QR PromptPay เพื่อชำระเงินให้ตรงยอด ระบบจะตรวจสอบและปลดล็อกสิทธิ์ให้อัตโนมัติ
                </p>
              </div>
              <div className={styles.successCard}>
                <div className={styles.qrMount}>
                  <PromptPayQRWidget orderId={order.orderId} />
                </div>
                <div className={styles.successMeta}>
                  <span>
                    <ShieldIcon />
                    ตรวจสอบยอดจากระบบ
                  </span>
                  <span>
                    <span aria-hidden="true" style={{ color: 'var(--co-gold)' }}>◆</span>
                    รองรับ PromptPay QR
                  </span>
                </div>
              </div>
              <div className={styles.successLinks}>
                <a className={styles.primaryBtn} href="/checkout/slip-upload">อัปโหลดสลิป / ตรวจสอบการชำระเงิน</a>
                <a className={styles.ghostBtn} href="/cart">กลับไปตะกร้า</a>
                <a className={styles.ghostBtn} href="/storefront">เลือกสินค้าต่อ</a>
              </div>
            </div>
          ) : (
            <div className={styles.layout}>
              <div className={styles.mainCol}>
                <section className={styles.panel} aria-labelledby="checkout-items-title">
                  <div className={styles.panelHead}>
                    <div>
                      <h2 id="checkout-items-title" className={styles.panelTitle}>รายการในคำสั่งซื้อ</h2>
                      <p className={styles.panelSub}>ตรวจสอบรายการสินค้าก่อนยืนยันการชำระเงิน</p>
                    </div>
                    {cart ? (
                      <span className={styles.badge}>
                        {allItems.length} รายการ
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.panelBody}>
                    {!cart && uiState === 'ERROR' ? (
                      <div className={styles.emptyState} role="alert">
                        <EmptyCartIcon />
                        <h2>โหลดข้อมูลตะกร้าไม่สำเร็จ</h2>
                        <p>ไม่สามารถดึงข้อมูลคำสั่งซื้อได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง</p>
                        <div className={styles.emptyActions}>
                          <button type="button" className={styles.ghostBtn} onClick={retry}>ลองใหม่</button>
                        </div>
                      </div>
                    ) : isEmpty ? (
                      <div className={styles.emptyState}>
                        <EmptyCartIcon />
                        <h2>ยังไม่มีสินค้าในตะกร้า</h2>
                        <p>เลือกสินค้าที่ต้องการก่อน แล้วกลับมาชำระเงินที่หน้านี้</p>
                        <div className={styles.emptyActions}>
                          <a className={styles.ghostBtn} href="/storefront">ไปเลือกสินค้า</a>
                        </div>
                      </div>
                    ) : (
                      <ul className={styles.itemList}>
                        {allItems.map((item) => (
                          <li key={item.cartItemId} className={styles.itemRow}>
                            <div className={styles.itemMain}>
                              <span className={styles.itemTitle}>{item.title}</span>
                              <span className={styles.itemMeta}>
                                จำนวน {item.quantity} · {formatBaht(item.unitPrice)} ต่อชิ้น
                              </span>
                              <span className={styles.typePill} data-kind={item.itemCategory}>
                                {item.itemCategory === 'DIGITAL' ? 'DIGITAL' : 'PHYSICAL'}
                              </span>
                            </div>
                            <span className={styles.itemPrice}>{formatBaht(item.unitPrice * item.quantity)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>

                <section className={styles.panel} aria-labelledby="checkout-payment-title">
                  <div className={styles.panelHead}>
                    <div>
                      <h2 id="checkout-payment-title" className={styles.panelTitle}>วิธีชำระเงิน</h2>
                      <p className={styles.panelSub}>ชำระผ่านช่องทางที่ระบบอนุญาต และแนบสลิปเพื่อยืนยันอัตโนมัติ</p>
                    </div>
                    <span className={`${styles.badge} ${styles.badgeEmerald}`}>พร้อมใช้งาน</span>
                  </div>
                  <div className={styles.panelBody}>
                    <div className={styles.methodCard}>
                      <span className={styles.methodIcon}><QrIcon /></span>
                      <div className={styles.methodBody}>
                        <strong>PromptPay / โอนบัญชีที่ขึ้นบัญชีขาว (Whitelisted)</strong>
                        <p>สร้าง QR/ข้อมูลชำระจากระบบตามยอดคำสั่งซื้อจริง และอัปโหลดสลิปที่ <a href="/checkout/slip-upload" style={{ color: 'inherit' }}>/checkout/slip-upload</a> เพื่อตรวจสอบอัตโนมัติ</p>
                      </div>
                      <span className={styles.methodCheck}><CheckIcon /></span>
                    </div>

                    <div className={styles.divider} />

                    <ul className={styles.guardList} aria-label="ข้อมูลความปลอดภัย">
                      <li className={styles.guardItem}>
                        <span className={styles.guardIcon}><ShieldIcon /></span>
                        <span>ยอดชำระและรายการสินค้าคำนวณจากระบบ (Server Quote) เพื่อความถูกต้องของคำสั่งซื้อ</span>
                      </li>
                      <li className={styles.guardItem}>
                        <span className={styles.guardIcon}><ShieldIcon /></span>
                        <span>ตรวจสลิปตามเงื่อนไขระบบ รวมกรอบความคลาดเคลื่อน HR-06 (±5%) และสถานะ Approved by Grace เมื่อระบบอนุญาต</span>
                      </li>
                      <li className={styles.guardItem}>
                        <span className={styles.guardIcon}><ShieldIcon /></span>
                        <span>หลังคำสั่งซื้อเคลียร์ 3 เงื่อนไข ระบบจะปลดล็อกสิทธิ์ตามสถานะที่ยืนยันแล้ว (ไม่คำนวณ CV/PV บน Client)</span>
                      </li>
                      <li className={styles.guardItem}>
                        <span className={styles.guardIcon}><ShieldIcon /></span>
                        <span>คง Attribution (enroller/campaign) ตามระบบ โดยไม่ทับ binary_placements หรือสร้าง Loop ใน Lineage</span>
                      </li>
                    </ul>
                  </div>
                </section>
              </div>

              <aside className={styles.rail} aria-labelledby="checkout-summary-title">
                <section className={styles.panel}>
                  <div className={styles.panelHead}>
                    <div>
                      <h2 id="checkout-summary-title" className={styles.panelTitle}>สรุปยอดชำระ</h2>
                      <p className={styles.panelSub}>ยอดอ้างอิงจากข้อมูลตะกร้าล่าสุด</p>
                    </div>
                    <span className={`${styles.badge} ${styles.badgeGold}`}>Quote</span>
                  </div>
                  <div className={styles.panelBody}>
                    {cart ? (
                      <>
                        <div className={styles.summaryRows}>
                          <div className={styles.summaryRow}>
                            <span>สินค้าดิจิทัล ({cart.digitalItems.length})</span>
                            <strong>{formatBaht(cart.digitalSubtotal)}</strong>
                          </div>
                          <div className={styles.summaryRow}>
                            <span>สินค้าจริง ({cart.physicalItems.length})</span>
                            <strong>{formatBaht(cart.physicalSubtotal)}</strong>
                          </div>
                          <div className={styles.summaryRow}>
                            <span>ค่าจัดส่ง/ภาษี/WHT (โดยประมาณ)</span>
                            <strong>{cart.estimatedShippingFee === 0 ? '—' : formatBaht(cart.estimatedShippingFee)}</strong>
                          </div>
                          {cart.appliedDiscountAmount > 0 ? (
                            <div className={styles.summaryRow}>
                              <span>ส่วนลด</span>
                              <strong>-{formatBaht(cart.appliedDiscountAmount)}</strong>
                            </div>
                          ) : null}
                        </div>

                        <div className={styles.divider} />

                        <div className={styles.totalRow}>
                          <span className={styles.totalLabel}>รวมสุทธิ</span>
                          <span className={styles.totalValue}>{formatBaht(cart.grandTotalAmount)}</span>
                        </div>
                        <p className={styles.totalNote}>
                          {cart.requiresShippingAddress
                            ? 'คำสั่งซื้อนี้มีสินค้าจริง ระบบจะคำนวณค่าจัดส่งตามที่อยู่จัดส่งที่เลือก'
                            : 'คำสั่งซื้อนี้เป็นสินค้าดิจิทัล ไม่ต้องจัดส่ง'}
                        </p>
                      </>
                    ) : (
                      <div className={styles.skStack}>
                        <div className={`${styles.skeleton} ${styles.skLine}`} />
                        <div className={`${styles.skeleton} ${styles.skLine}`} />
                        <div className={`${styles.skeleton} ${styles.skLineShort}`} />
                      </div>
                    )}

                    {error ? (
                      <div className={styles.errorBox} role="alert">
                        <AlertIcon />
                        <div>
                          <strong>ไม่สามารถดำเนินการได้</strong>
                          <span>{error}</span>
                        </div>
                      </div>
                    ) : null}

                    <div className={`${styles.actions} ${styles.desktopAction}`}>
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={confirm}
                        disabled={!canConfirm}
                      >
                        {uiState === 'LOADING' ? 'กำลังสร้างคำสั่งซื้อ...' : 'ยืนยันการสั่งซื้อ'}
                      </button>
                      {uiState === 'ERROR' && cart ? (
                        <button type="button" className={styles.ghostBtn} onClick={retry}>
                          ลองใหม่อีกครั้ง
                        </button>
                      ) : null}
                      <a className={styles.ghostBtn} href="/cart">แก้ไขตะกร้า</a>
                    </div>
                  </div>
                </section>

                <div className={styles.footerNote}>
                  <strong>หมายเหตุ:</strong> การชำระเงินจะสร้างคำสั่งซื้อจากรายการในตะกร้าปัจจุบัน (แนบ X-Idempotency-Key ฝั่งระบบ)
                  หากพบสถานะราคา/สต็อก/คำสั่งซื้อเปลี่ยน (เช่น QUOTE_EXPIRED / PRICE_CHANGED / MODERATION_LOCKED) กรุณากลับไปตรวจสอบที่ <a href="/cart" style={{ color: 'inherit' }}>/cart</a> ก่อนยืนยัน
                  <br />
                  <span>ยอมรับนโยบายที่เกี่ยวข้อง: <a href="/consent" style={{ color: 'inherit' }}>/consent (PDPA)</a> · ช่วยเหลือ <a href="/support" style={{ color: 'inherit' }}>/support</a> · ข้อพิพาท <a href="/dispute" style={{ color: 'inherit' }}>/dispute</a> · ตรวจสอบใบรับรอง <a href="/verify/certificate/sample-certificate" style={{ color: 'inherit' }}>/verify/certificate/[certificateNo]</a></span>
                </div>
              </aside>
            </div>
          )}

          {/* Mobile sticky CTA (hidden on desktop via CSS) */}
          {uiState !== 'SUCCESS' && uiState !== 'LIFF_INIT' ? (
            <div className={styles.mobileBar} aria-label="แถบยืนยันการชำระเงิน">
              <div className={styles.mobileBarInner}>
                <div className={styles.mobileTotal}>
                  <span className={styles.mobileTotalLabel}>ยอดรวมสุทธิ</span>
                  <span className={styles.mobileTotalValue}>{cart ? formatBaht(cart.grandTotalAmount) : '—'}</span>
                </div>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={confirm}
                  disabled={!canConfirm}
                >
                  {uiState === 'LOADING' ? 'กำลังสร้าง...' : 'ยืนยันการสั่งซื้อ'}
                </button>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}

export function CheckoutScreen() {
  return (
    <Suspense
      fallback={
        <div className={styles.page}>
          <div className={styles.shell}>
            <div className={styles.topBar}>
              <div className={styles.brandRow}>
                <Crest />
                <div>
                  <span className={styles.brandName}>Sovereign Commerce</span>
                  <div className={styles.brandMeta}>
                    <span className={styles.region}>TH</span>
                    <span className={styles.shellBadge}>Web Portal · Checkout</span>
                  </div>
                </div>
              </div>
            </div>
            <main id="checkout-main" aria-busy="true">
              <div className={styles.pageHead}>
                <p className={styles.eyebrow}><span aria-hidden="true">●</span>Secure checkout</p>
                <p className={styles.title} aria-hidden="true">ยืนยันคำสั่งซื้อ</p>
                <p className={styles.lead}>กำลังโหลดข้อมูลการชำระเงิน...</p>
              </div>
              <div className={styles.layout}>
                <div className={styles.mainCol}>
                  <section className={styles.panel}>
                    <div className={styles.panelBody} style={{ paddingTop: 18 }}>
                      <div className={styles.skStack}>
                        <div className={`${styles.skeleton} ${styles.skLine}`} />
                        <div className={`${styles.skeleton} ${styles.skBlock}`} />
                      </div>
                    </div>
                  </section>
                </div>
                <div className={styles.rail}>
                  <section className={styles.panel}>
                    <div className={styles.panelBody} style={{ paddingTop: 18 }}>
                      <div className={`${styles.skeleton} ${styles.skBlockTall}`} />
                    </div>
                  </section>
                </div>
              </div>
            </main>
          </div>
        </div>
      }
    >
      <CheckoutInner />
    </Suspense>
  );
}

export default CheckoutScreen;
