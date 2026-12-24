'use client';

// SSOT Phase 073 Task 7 — Product Builder (multi-format upsert Studio)
// Canonical: apps/frontend/app/(dashboard)/merchant/products/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { merchantApi } from '../../../../lib/dashboard/dashboard-client';
import s from '../../../../components/dashboard/dashboard.module.css';

function BuilderInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: '', slug: '', description: '', coverImageUrl: '',
    productType: 'PHYSICAL_BOOK', price: '100', stockQty: '10', sku: '',
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await merchantApi(slug).upsertProduct({
        title: form.title, slug: form.slug, description: form.description,
        coverImageUrl: form.coverImageUrl, productType: form.productType,
        price: Number(form.price),
        ...(form.productType === 'PHYSICAL_BOOK'
          ? { physicalDetail: { weightGrams: 500, stockQty: Number(form.stockQty), sku: form.sku } }
          : {}),
      });
      setMsg(`บันทึกสำเร็จ (${res.updated ? 'อัปเดต' : 'สร้างใหม่'}): ${res.slug}`);
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className={s.page}>
      <div className={s.pageHeader}>
        <div className={s.pageHeaderText}>
          <span className={s.kicker}>Product Builder</span>
          <h1 className={s.title}>จัดการสินค้าและคอร์ส</h1>
          <p className={s.subtitle}>สร้างหรืออัปเดตสินค้าหลายรูปแบบ (หนังสือ, E-Book, คอร์ส, Bundle) ด้วยข้อมูลที่พร้อมเผยแพร่และตรวจสอบได้</p>
        </div>
      </div>

      <div className={s.split}>
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ข้อมูลสินค้า</h2>
              <p className={s.panelSub}>กรอกข้อมูลหลักให้ครบก่อนบันทึก ระบบจะสร้างหรืออัปเดตตาม slug</p>
            </div>
            <span className={`${s.badge} ${s.badgeInfo}`}>{slug}</span>
          </div>
          <div className={s.panelBody}>
            <form onSubmit={submit} className={s.form}>
              <div className={s.formGrid}>
                <label className={s.field}>
                  <span className={s.label}>ชื่อสินค้า</span>
                  <input className={s.input} placeholder="เช่น หนังสือ Sovereign Growth" value={form.title} onChange={set('title')} required minLength={3} />
                </label>
                <label className={s.field}>
                  <span className={s.label}>Slug</span>
                  <input className={s.input} placeholder="sovereign-growth" value={form.slug} onChange={set('slug')} required minLength={3} />
                </label>
                <label className={`${s.field} ${s.fieldFull}`}>
                  <span className={s.label}>คำอธิบาย</span>
                  <textarea className={s.textarea} placeholder="อธิบายคุณค่า จุดเด่น และสิ่งที่ผู้ซื้อจะได้รับ" value={form.description} onChange={set('description')} required />
                </label>
                <label className={`${s.field} ${s.fieldFull}`}>
                  <span className={s.label}>URL รูปปก</span>
                  <input className={s.input} placeholder="https://..." value={form.coverImageUrl} onChange={set('coverImageUrl')} required />
                </label>
                <label className={s.field}>
                  <span className={s.label}>ประเภทสินค้า</span>
                  <select className={s.select} value={form.productType} onChange={set('productType')}>
                    <option value="PHYSICAL_BOOK">หนังสือเล่ม (Physical)</option>
                    <option value="EBOOK">E-Book</option>
                    <option value="ELEARNING_COURSE">คอร์สเรียน</option>
                    <option value="HYBRID_BUNDLE">Bundle</option>
                  </select>
                </label>
                <label className={s.field}>
                  <span className={s.label}>ราคา (บาท)</span>
                  <input className={s.input} placeholder="100" type="number" min={1} value={form.price} onChange={set('price')} required />
                </label>
                {form.productType === 'PHYSICAL_BOOK' && (
                  <>
                    <label className={s.field}>
                      <span className={s.label}>SKU</span>
                      <input className={s.input} placeholder="BOOK-001" value={form.sku} onChange={set('sku')} required />
                    </label>
                    <label className={s.field}>
                      <span className={s.label}>จำนวนสต็อก</span>
                      <input className={s.input} placeholder="10" type="number" min={0} value={form.stockQty} onChange={set('stockQty')} required />
                    </label>
                  </>
                )}
              </div>
              <div className={s.actions}>
                <button type="submit" className={s.btnPrimary} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึกสินค้า'}</button>
                <span className={s.hint}>ระบบจะตรวจสอบข้อมูลก่อนเผยแพร่</span>
              </div>
            </form>
            {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>{msg.replace(/^ERROR:\s*/, '')}</div>}
          </div>
        </section>

        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>แนวทางการตั้งสินค้า</h2>
              <p className={s.panelSub}>ลดข้อผิดพลาดก่อนขึ้นขาย</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <ul className={s.noteList}>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGreen}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>Slug ต้องไม่ซ้ำ</strong><div>ใช้ตัวอักษรอังกฤษและขีดกลาง เพื่อให้ลิงก์ชัดเจนและค้นหาง่าย</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGold}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>รูปปกควรคมชัด</strong><div>แนะนำภาพแนวตั้ง/สี่เหลี่ยมที่อ่านชื่อสินค้าได้บนมือถือ</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGreen}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>สินค้ากายภาพต้องมี SKU</strong><div>ช่วยให้สต็อก fulfillment และการพิมพ์ใบปะหน้าตรงกัน</div></div></li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function MerchantProductsPage() {
  return (
    <Suspense fallback={null}>
      <BuilderInner />
    </Suspense>
  );
}
