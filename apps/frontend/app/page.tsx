// Web entry hub. Keeps the Phase 001 file contract while replacing the
// bootstrap placeholder with links to the real routes.
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ebook Platform',
  description: 'Multi-tenant e-book, e-learning and social commerce platform',
};

const SECTIONS: Array<{ title: string; description: string; links: Array<{ href: string; label: string }> }> = [
  {
    title: 'ร้านค้าและคลังหนังสือ',
    description: 'เลือกซื้อและอ่าน E-Book / คอร์สเรียน',
    links: [
      { href: '/catalog', label: 'แค็ตตาล็อก' },
      { href: '/cart', label: 'ตะกร้า' },
      { href: '/library', label: 'คลังของฉัน' },
      { href: '/orders', label: 'คำสั่งซื้อ' },
    ],
  },
  {
    title: 'บัญชีผู้ใช้',
    description: 'เข้าสู่ระบบด้วย LINE, Google หรืออีเมล',
    links: [
      { href: '/login', label: 'เข้าสู่ระบบ' },
      { href: '/auth', label: 'ยืนยันตัวตน LINE' },
      { href: '/consent', label: 'ตั้งค่าความยินยอม' },
    ],
  },
  {
    title: 'ผู้ขาย / ผู้สอน',
    description: 'จัดการสินค้า รายได้ และสตูดิโอคอนเทนต์',
    links: [
      { href: '/merchant', label: 'Merchant' },
      { href: '/builder', label: 'Course Builder' },
      { href: '/payout-center', label: 'Payout Center' },
    ],
  },
  {
    title: 'ผู้ดูแลระบบ',
    description: 'จัดการผู้ใช้ KYC และการเงิน',
    links: [
      { href: '/admin/users', label: 'จัดการผู้ใช้' },
      { href: '/admin/kyc-queue', label: 'คิว KYC' },
      { href: '/financial-clearinghouse', label: 'Clearinghouse' },
    ],
  },
  {
    title: 'บริการสาธารณะ',
    description: 'ไม่ต้องเข้าสู่ระบบ',
    links: [
      { href: '/verify/certificate/CERT-TEST', label: 'ตรวจสอบใบรับรอง' },
      { href: '/auth/qr-login', label: 'QR Login' },
    ],
  },
];

export default function Page() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-bold">Omni-Channel E-Book Platform</h1>
        <p className="mt-1 text-sm text-gray-600">
          เลือกเมนูด้านล่างเพื่อเริ่มใช้งาน (LIFF/MINI App และ Web App ใช้ frontend ชุดเดียวกัน)
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => (
          <section key={section.title} className="rounded-xl border p-4">
            <h2 className="font-semibold">{section.title}</h2>
            <p className="mt-1 text-sm text-gray-600">{section.description}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {section.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-block rounded-full border px-3 py-1 text-sm hover:bg-gray-50"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
