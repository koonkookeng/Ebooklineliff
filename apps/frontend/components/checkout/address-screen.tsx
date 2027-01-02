'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PermissionDialog } from '../permissions/PermissionDialog';
import { reverseGeocode } from '../../lib/permissions/permission-client';
import { fetchSmartCart } from '../../lib/cart';
import { requoteOrder } from '../../lib/checkout-drift';
import type { GrantedCoords } from '../../hooks/useDevicePermissions';
import styles from './address.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface AddressDraft {
  name: string;
  phone: string;
  addressLine: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
}

const EMPTY: AddressDraft = {
  name: '',
  phone: '',
  addressLine: '',
  subdistrict: '',
  district: '',
  province: '',
  postalCode: '',
};

function draftKey(tenant: string): string {
  return `address-draft:${tenant}`;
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

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.7" />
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

function AlertIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12 2.4 2.4 4.8-5.2" />
    </svg>
  );
}

function Stepper() {
  const steps = [
    { no: '1', title: 'ที่อยู่จัดส่ง', sub: 'Shipping address' },
    { no: '2', title: 'ยืนยันคำสั่งซื้อ', sub: 'Review & confirm' },
    { no: '3', title: 'ชำระเงิน', sub: 'Secure payment' },
  ];
  return (
    <ol className={styles.stepper} aria-label="ขั้นตอนการสั่งซื้อ">
      {steps.map((s, i) => (
        <li key={s.no} className={styles.step} data-active={i === 0} data-done={false}>
          <span className={styles.stepNo} aria-hidden="true">{s.no}</span>
          <span className={styles.stepText}>
            <strong>{s.title}</strong>
            <span>{s.sub}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Field(props: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  name: string;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{props.label}</span>
      <input
        className={styles.input}
        name={props.name}
        value={props.value}
        placeholder={props.placeholder}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  );
}

function AddressInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const tenantName = params.get('tenantName') ?? 'แพลตฟอร์ม';
  const [draft, setDraft] = useState<AddressDraft>(EMPTY);
  const [uiState, setUiState] = useState<UiState>('LIFF_INIT');
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [drift, setDrift] = useState<{ displayed: number; server: number } | null>(null);
  const lastCoords = useRef<GrantedCoords | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey(tenant));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AddressDraft>;
        setDraft({ ...EMPTY, ...parsed });
      }
    } catch {
      // No draft yet or storage unavailable; keep empty form.
    } finally {
      setUiState('IDLE');
    }
  }, [tenant]);

  const setField = (patch: Partial<AddressDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaveError(null);
    setUiState((prev) => (prev === 'SUCCESS' || prev === 'ERROR' ? 'IDLE' : prev));
  };

  const fillFromCoords = async (coords: GrantedCoords) => {
    lastCoords.current = coords;
    setLocating(true);
    setGeoError(null);
    setUiState('LOADING');
    const result = await reverseGeocode(coords.latitude, coords.longitude);
    setLocating(false);
    if (!result) {
      setGeoError('ค้นหาที่อยู่จากพิกัดไม่สำเร็จ กรุณากรอกที่อยู่ด้วยตนเอง');
      setUiState('ERROR');
      return;
    }
    setDraft((d) => ({
      ...d,
      subdistrict: result.subdistrict,
      district: result.district,
      province: result.province,
      postalCode: result.postalCode,
    }));
    setUiState('IDLE');
  };

  const save = () => {
    setSaveError(null);
    setDrift(null);
    setUiState('LOADING');
    try {
      localStorage.setItem(draftKey(tenant), JSON.stringify(draft));
      setUiState('SUCCESS');
      // Phase 168 Drift Re-quote Guard: re-quote when shipping address changes.
      void (async () => {
        try {
          const cart = await fetchSmartCart(`${draft.postalCode}|${draft.province}|${draft.district}`);
          const check = await requoteOrder({
            tenantId: tenant === 'default' ? undefined : tenant,
            addressId: `${draft.postalCode}|${draft.province}|${draft.district}`,
            displayedTotal: cart.grandTotalAmount,
          });
          if (check.drifted && check.serverTotal !== null) {
            setDrift({ displayed: check.displayedTotal, server: check.serverTotal });
          }
        } catch {
          // Address draft is saved; server quote check stays best-effort offline.
        }
      })();
    } catch {
      setSaveError('ไม่สามารถบันทึกที่อยู่ได้ กรุณาลองอีกครั้ง');
      setUiState('ERROR');
    }
  };

  const retry = () => {
    setGeoError(null);
    setSaveError(null);
    setUiState('IDLE');
  };

  const continueHref = useMemo(() => {
    const q = new URLSearchParams();
    if (tenant && tenant !== 'default') q.set('tenant', tenant);
    const suffix = q.toString();
    return suffix ? `/checkout?${suffix}` : '/checkout';
  }, [tenant]);

  const cartHref = useMemo(() => {
    const q = new URLSearchParams();
    if (tenant && tenant !== 'default') q.set('tenant', tenant);
    const suffix = q.toString();
    return suffix ? `/cart?${suffix}` : '/cart';
  }, [tenant]);

  const hasDraftContent = Object.values(draft).some((v) => v.trim().length > 0);

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#address-main">ข้ามไปยังเนื้อหาหลัก</a>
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
          <a className={styles.backLink} href={continueHref}>
            <span aria-hidden="true">←</span>
            กลับไปหน้าชำระเงิน
          </a>
        </header>

        <main id="address-main" className={styles.main} aria-busy={uiState === 'LIFF_INIT' || uiState === 'LOADING'}>
          <div className={styles.pageHead}>
            <p className={styles.eyebrow}>
              <span aria-hidden="true">●</span>
              Secure delivery details
            </p>
            <h1 className={styles.title}>ที่อยู่จัดส่ง</h1>
            <p className={styles.lead}>
              กรอกที่อยู่สำหรับจัดส่งสินค้า ระบบจะบันทึกเฉพาะข้อความที่อยู่ในเครื่องของคุณ และใช้พิกัด GPS เพื่อช่วยเติมที่อยู่เท่านั้น
            </p>
          </div>

          <Stepper />

          {uiState === 'LIFF_INIT' ? (
            <div className={styles.layout} aria-label="กำลังโหลดฟอร์มที่อยู่">
              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <div>
                    <div className={`${styles.skeleton} ${styles.skTitle}`} />
                    <div className={`${styles.skeleton} ${styles.skSub}`} />
                  </div>
                </div>
                <div className={styles.panelBody}>
                  <div className={styles.skStack}>
                    <div className={`${styles.skeleton} ${styles.skLine}`} />
                    <div className={`${styles.skeleton} ${styles.skLine}`} />
                    <div className={`${styles.skeleton} ${styles.skLine}`} />
                    <div className={`${styles.skeleton} ${styles.skBlock}`} />
                  </div>
                </div>
              </section>
              <aside className={styles.rail}>
                <div className={styles.panel}>
                  <div className={styles.panelBody}>
                    <div className={styles.skStack}>
                      <div className={`${styles.skeleton} ${styles.skLine}`} />
                      <div className={`${styles.skeleton} ${styles.skLineShort}`} />
                      <div className={`${styles.skeleton} ${styles.skBlock}`} />
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            <div className={styles.layout}>
              <section className={styles.panel} aria-labelledby="address-form-title">
                <div className={styles.panelHead}>
                  <div>
                    <div className={styles.panelTitleRow}>
                      <span className={styles.panelIcon}><PinIcon /></span>
                      <div>
                        <h2 id="address-form-title" className={styles.panelTitle}>ข้อมูลผู้รับและที่อยู่</h2>
                        <p className={styles.panelSub}>ใช้สำหรับจัดส่งสินค้ากายภาพของคำสั่งซื้อนี้</p>
                      </div>
                    </div>
                  </div>
                  <span className={styles.badge} data-tone={uiState === 'SUCCESS' ? 'ok' : 'neutral'}>
                    {uiState === 'SUCCESS' ? 'บันทึกแล้ว' : hasDraftContent ? 'แบบร่าง' : 'ยังไม่บันทึก'}
                  </span>
                </div>

                <div className={styles.panelBody}>
                  <div className={styles.gpsCard}>
                    <div className={styles.gpsCopy}>
                      <p className={styles.gpsTitle}>เติมที่อยู่อัตโนมัติจากตำแหน่งปัจจุบัน</p>
                      <p className={styles.gpsText}>
                        ระบบจะใช้พิกัดเพื่อค้นหาตำบล อำเภอ จังหวัด และรหัสไปรษณีย์เท่านั้น จะไม่บันทึกพิกัดดิบลงในแบบร่าง
                      </p>
                    </div>
                    <div className={styles.gpsAction}>
                      <PermissionDialog
                        permissionType="GEOLOCATION"
                        purpose={`shipping address autofill (${tenant})`}
                        triggerLabel="ใช้ตำแหน่งปัจจุบัน (GPS)"
                        tenantName={tenantName}
                        onGranted={(_stream, coords) => {
                          if (coords) void fillFromCoords(coords);
                        }}
                      >
                        {() => (
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={() => {
                              const cached = lastCoords.current;
                              if (cached) void fillFromCoords(cached);
                            }}
                            disabled={locating}
                          >
                            {locating ? 'กำลังค้นหาที่อยู่...' : 'ดึงที่อยู่จากพิกัดอีกครั้ง'}
                          </button>
                        )}
                      </PermissionDialog>
                    </div>
                  </div>

                  {geoError ? (
                    <div className={styles.alert} role="alert" data-tone="error">
                      <span className={styles.alertIcon}><AlertIcon /></span>
                      <div className={styles.alertBody}>
                        <p className={styles.alertTitle}>ไม่สามารถเติมที่อยู่อัตโนมัติได้</p>
                        <p className={styles.alertText}>{geoError}</p>
                      </div>
                    </div>
                  ) : null}

                  {saveError ? (
                    <div className={styles.alert} role="alert" data-tone="error">
                      <span className={styles.alertIcon}><AlertIcon /></span>
                      <div className={styles.alertBody}>
                        <p className={styles.alertTitle}>บันทึกที่อยู่ไม่สำเร็จ</p>
                        <p className={styles.alertText}>{saveError}</p>
                        <button type="button" className={styles.inlineRetry} onClick={retry}>ลองใหม่</button>
                      </div>
                    </div>
                  ) : null}

                  {drift ? (
                    <div className={styles.alert} role="alert" data-tone="error" data-drift-requote-guard="true">
                      <span className={styles.alertIcon}><AlertIcon /></span>
                      <div className={styles.alertBody}>
                        <p className={styles.alertTitle}>ยอดชำระเปลี่ยนแปลงจากเซิร์ฟเวอร์หลังเปลี่ยนที่อยู่</p>
                        <p className={styles.alertText}>
                          ยอดเดิม {drift.displayed.toLocaleString('th-TH')} บาท → ยอดใหม่ {drift.server.toLocaleString('th-TH')} บาท กรุณาตรวจสอบและยืนยันที่หน้าชำระเงิน
                        </p>
                        <a className={styles.inlineRetry} href={continueHref}>ไปตรวจสอบยอดใหม่</a>
                      </div>
                    </div>
                  ) : null}

                  {uiState === 'SUCCESS' ? (
                    <div className={styles.alert} role="status" data-tone="success">
                      <span className={styles.alertIcon}><CheckIcon /></span>
                      <div className={styles.alertBody}>
                        <p className={styles.alertTitle}>บันทึกที่อยู่แล้ว</p>
                        <p className={styles.alertText}>บันทึกแบบร่างที่อยู่ในอุปกรณ์นี้แล้ว (เฉพาะข้อความที่อยู่ ไม่เก็บพิกัด)</p>
                      </div>
                    </div>
                  ) : null}

                  <form
                    className={styles.form}
                    onSubmit={(e) => {
                      e.preventDefault();
                      save();
                    }}
                  >
                    <div className={styles.fieldGrid}>
                      <Field label="ชื่อผู้รับ" name="name" value={draft.name} placeholder="ชื่อ-นามสกุล" autoComplete="name" onChange={(v) => setField({ name: v })} />
                      <Field label="เบอร์โทรศัพท์" name="phone" value={draft.phone} placeholder="08xxxxxxxx" autoComplete="tel" inputMode="tel" onChange={(v) => setField({ phone: v })} />
                    </div>

                    <Field label="ที่อยู่ (บ้านเลขที่ ถนน ซอย)" name="addressLine" value={draft.addressLine} placeholder="บ้านเลขที่ ถนน ซอย" autoComplete="street-address" onChange={(v) => setField({ addressLine: v })} />

                    <div className={styles.fieldGrid}>
                      <Field label="ตำบล/แขวง" name="subdistrict" value={draft.subdistrict} placeholder="ตำบล/แขวง" onChange={(v) => setField({ subdistrict: v })} />
                      <Field label="อำเภอ/เขต" name="district" value={draft.district} placeholder="อำเภอ/เขต" onChange={(v) => setField({ district: v })} />
                      <Field label="จังหวัด" name="province" value={draft.province} placeholder="จังหวัด" autoComplete="address-level1" onChange={(v) => setField({ province: v })} />
                      <Field label="รหัสไปรษณีย์" name="postalCode" value={draft.postalCode} placeholder="เช่น 10110" autoComplete="postal-code" inputMode="numeric" onChange={(v) => setField({ postalCode: v })} />
                    </div>

                    <div className={styles.formActions}>
                      <button type="submit" className={styles.primaryBtn} disabled={uiState === 'LOADING'}>
                        {uiState === 'LOADING' ? 'กำลังบันทึก...' : 'บันทึกที่อยู่'}
                      </button>
                      <a className={styles.ghostBtn} href={continueHref}>
                        ไปหน้าชำระเงิน
                      </a>
                    </div>
                  </form>
                </div>
              </section>

              <aside className={styles.rail} aria-label="สรุปการจัดส่ง">
                <section className={styles.panel}>
                  <div className={styles.panelHead}>
                    <div>
                      <h2 className={styles.panelTitle}>ความปลอดภัยของข้อมูล</h2>
                      <p className={styles.panelSub}>ข้อมูลที่อยู่ถูกใช้เพื่อการจัดส่งเท่านั้น</p>
                    </div>
                  </div>
                  <div className={styles.panelBody}>
                    <ul className={styles.factList}>
                      <li className={styles.factItem}>
                        <span className={styles.factIcon}><ShieldIcon /></span>
                        <span className={styles.factText}><strong>ไม่เก็บพิกัด GPS</strong><span>ระบบใช้พิกัดชั่วคราวเพื่อค้นหาที่อยู่ แล้วไม่บันทึกค่าละติจูด/ลองจิจูดในแบบร่าง</span></span>
                      </li>
                      <li className={styles.factItem}>
                        <span className={styles.factIcon}><CheckIcon /></span>
                        <span className={styles.factText}><strong>บันทึกแบบร่างในเครื่อง</strong><span>ที่อยู่ที่กรอกจะถูกเก็บไว้ในอุปกรณ์นี้ตาม tenant เพื่อให้กลับมากรอกต่อได้</span></span>
                      </li>
                      <li className={styles.factItem}>
                        <span className={styles.factIcon}><PinIcon /></span>
                        <span className={styles.factText}><strong>ตรวจสอบก่อนชำระเงิน</strong><span>คุณสามารถกลับไปแก้ไขที่อยู่ได้ก่อนยืนยันคำสั่งซื้อ</span></span>
                      </li>
                    </ul>
                  </div>
                </section>

                <section className={styles.panel}>
                  <div className={styles.panelHead}>
                    <div>
                      <h2 className={styles.panelTitle}>ขั้นตอนถัดไป</h2>
                      <p className={styles.panelSub}>เมื่อบันทึกที่อยู่แล้ว ให้กลับไปยืนยันคำสั่งซื้อ</p>
                    </div>
                  </div>
                  <div className={styles.panelBody}>
                    <div className={styles.nextCard}>
                      <p className={styles.nextLabel}>สถานะ</p>
                      <p className={styles.nextValue} data-tone={uiState === 'SUCCESS' ? 'ok' : 'muted'}>
                        {uiState === 'SUCCESS' ? 'พร้อมไปหน้าชำระเงิน' : uiState === 'ERROR' ? 'ต้องตรวจสอบข้อมูล' : 'กรอกหรือบันทึกที่อยู่'}
                      </p>
                      <p className={styles.nextHint}>
                        ปุ่ม “ไปหน้าชำระเงิน” จะพาคุณกลับไปหน้า checkout เพื่อยืนยันรายการและสร้างคำสั่งซื้อ
                      </p>
                      <a className={styles.primaryLink} href={continueHref}>
                        ไปหน้าชำระเงิน
                      </a>
                      <a className={styles.secondaryLink} href={cartHref}>
                        กลับไปตะกร้า
                      </a>
                    </div>
                  </div>
                </section>
              </aside>
            </div>
          )}
        </main>

        <footer className={styles.footer}>
          <span>© Sovereign Commerce</span>
          <span className={styles.footerMeta}>ที่อยู่จัดส่ง · ข้อมูลถูกเก็บเท่าที่จำเป็น</span>
        </footer>
      </div>

      <div className={styles.mobileBar}>
        <div className={styles.mobileBarInner}>
          <div className={styles.mobileBarCopy}>
            <span className={styles.mobileBarLabel}>ที่อยู่จัดส่ง</span>
            <strong className={styles.mobileBarValue}>{uiState === 'SUCCESS' ? 'บันทึกแล้ว' : 'กรอกข้อมูลผู้รับ'}</strong>
          </div>
          <a className={styles.mobileBarBtn} href={continueHref}>ไปชำระเงิน</a>
        </div>
      </div>
    </div>
  );
}

export function AddressScreen() {
  return (
    <Suspense fallback={<div className={styles.page}><div className={styles.shell}><div className={styles.loadingFallback} aria-busy="true">กำลังโหลดฟอร์มที่อยู่...</div></div></div>}>
      <AddressInner />
    </Suspense>
  );
}

export default AddressScreen;
