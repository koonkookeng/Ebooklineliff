// SSOT Phase 166 §6 A1 + screenshot/1_hub/hub.md — Hub link inventory.
// Canonical: apps/frontend/components/hub/hub-sections.ts
// - Eight groups exactly as specified; every route in the spec lives here once.
// - Dynamic routes (`[param]`) are listed but not clickable: we cannot invent a
//   product id in a static link, so they render as parameter chips instead of
//   dead links.
export type HubTone = 'brand' | 'gold' | 'info' | 'violet' | 'rose' | 'teal' | 'amber' | 'slate';

export interface HubLink {
  label: string;
  /** Canonical route template, e.g. `/pdp/[slug]`. */
  path: string;
  /** Navigable href; absent when the route needs runtime parameters. */
  href?: string;
}

export interface HubSection {
  id: string;
  title: string;
  /** Compact label for the sidebar rail and filter pills. */
  shortTitle: string;
  subtitle: string;
  /** Inline SVG path data (24x24, stroke) — no icon package in the bundle. */
  icon: string;
  tone: HubTone;
  links: HubLink[];
}

const nav = (label: string, path: string): HubLink => ({ label, path, href: path });
const param = (label: string, path: string): HubLink => ({ label, path });

export const HUB_SECTIONS: HubSection[] = [
  {
    id: 'entry',
    title: 'ทางเข้า / บัญชี / ระบบ',
    shortTitle: 'ทางเข้า / บัญชี',
    subtitle: 'Entry / Auth / System',
    tone: 'brand',
    icon: 'M12 3l7 4v5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V7zM9.5 12l1.8 1.8 3.4-3.6',
    links: [
      nav('เข้าสู่ระบบ', '/login'),
      nav('เข้าสู่ระบบสำเร็จ', '/login/success'),
      nav('ยืนยันตัวตน', '/auth'),
      nav('QR Login', '/auth/qr-login'),
      nav('สแกนล็อกอิน', '/scan-login'),
      nav('ความยินยอม', '/consent'),
      nav('ปิดปรับปรุง', '/maintenance'),
      nav('แซนด์บ็อกซ์', '/sandbox'),
    ],
  },
  {
    id: 'commerce',
    title: 'ร้านค้า / ค้นหา / แชร์',
    shortTitle: 'ร้านค้า / ค้นหา',
    subtitle: 'Storefront / Discovery / Share',
    tone: 'gold',
    icon: 'M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2',
    links: [
      nav('หน้าร้าน', '/storefront'),
      nav('แค็ตตาล็อก', '/catalog'),
      nav('ค้นหา', '/search'),
      param('รายละเอียดสินค้า', '/pdp/[slug]'),
      nav('แนะนำสำหรับคุณ', '/recommendations'),
      nav('Flash Sale', '/flash-sale'),
      nav('แคมเปญ', '/campaigns'),
      nav('แชร์', '/share'),
      nav('ตัวอย่างแชร์', '/share/preview'),
      nav('เปิดลิงก์', '/resolve'),
    ],
  },
  {
    id: 'checkout',
    title: 'ตะกร้า / ชำระเงิน / กระเป๋าเงิน',
    shortTitle: 'ตะกร้า / ชำระเงิน',
    subtitle: 'Cart / Checkout / Wallet',
    tone: 'info',
    icon: 'M3 6h18v12H3zM3 10h18M7 15h4',
    links: [
      nav('ตะกร้า', '/cart'),
      nav('กู้ตะกร้า', '/cart/recover'),
      nav('ชำระเงิน', '/checkout'),
      nav('ที่อยู่จัดส่ง', '/checkout/address'),
      param('ออเดอร์', '/checkout/[orderId]'),
      nav('ชำระเงิน (สลิป)', '/checkout/payment'),
      nav('แนบสลิป', '/checkout/slip-upload'),
      nav('กระเป๋าเงิน', '/wallet'),
      param('ใบเสร็จ', '/receipt/[orderId]'),
    ],
  },
  {
    id: 'learning',
    title: 'คลังของฉัน / การเรียน / เนื้อหา',
    shortTitle: 'คลัง / การเรียน',
    subtitle: 'Library / Learning / Content',
    tone: 'violet',
    icon: 'M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2zM13 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5z',
    links: [
      nav('คลังของฉัน', '/library'),
      nav('คำสั่งซื้อ', '/orders'),
      param('ติดตามพัสดุ', '/orders/[id]/tracking'),
      param('อ่านหนังสือ', '/reader/[productId]'),
      param('โน้ตสังคม', '/reader/[productId]/social'),
      param('ทดลองอ่าน', '/preview/[productId]'),
      param('เรียนวิดีโอ', '/player/[lessonId]'),
      param('บทเรียนคอร์ส', '/course/[courseId]/lesson/[lessonId]'),
      param('แบบทดสอบ', '/quiz/[lessonId]'),
      param('AI Chat', '/ai-chat/[productId]'),
      param('เรียนสด', '/live/[sessionId]'),
      param('ตรวจใบรับรอง', '/verify/cert/[id]'),
    ],
  },
  {
    id: 'profile',
    title: 'โปรไฟล์ / สังคม / สิทธิพิเศษ',
    shortTitle: 'โปรไฟล์ / สิทธิ',
    subtitle: 'Profile / Social / Rewards',
    tone: 'teal',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    links: [
      nav('โปรไฟล์', '/profile'),
      nav('ยืนยัน KYC', '/profile/kyc'),
      nav('พันธมิตร', '/affiliate'),
      nav('กิจกรรม/แต้ม', '/gamification'),
      nav('กลุ่มเรียน', '/squads'),
      param('รายละเอียดกลุ่ม', '/squads/[squadId]'),
      nav('ช่วยเหลือ', '/support'),
      nav('ข้อพิพาท', '/dispute'),
      nav('ความปลอดภัย', '/security/unusual-activity'),
      nav('ภาษี', '/tax'),
      nav('B2B Claim', '/b2b/claim'),
      nav('ส่งของขวัญ', '/gift/send'),
      nav('รับของขวัญ', '/gift/claim'),
      param('ซื้อกลุ่ม', '/group-buy/[roomId]'),
      nav('อุทธรณ์ผู้สร้าง', '/creator/appeals'),
      nav('KYC ผู้สร้าง', '/creator/kyc'),
    ],
  },
  {
    id: 'creator',
    title: 'ผู้สร้าง / ผู้ขาย / สตูดิโอ',
    shortTitle: 'ผู้สร้าง / ผู้ขาย',
    subtitle: 'Creator / Merchant / Studio',
    tone: 'amber',
    icon: 'M4 9l2-5h12l2 5M4 9v11h16V9M9 20v-6h6v6',
    links: [
      nav('Merchant', '/merchant'),
      nav('สินค้า', '/merchant/products'),
      nav('คำสั่งซื้อ', '/merchant/orders'),
      nav('วิเคราะห์', '/merchant/analytics'),
      nav('การจ่ายเงิน', '/merchant/payouts'),
      nav('สตูดิโอ', '/merchant/studio'),
      nav('คลังสินค้า', '/inventory'),
      nav('สต็อกหลายรายการ', '/inventory/batch'),
      nav('ป้ายสินค้า', '/inventory/labels'),
      nav('จัดส่ง', '/fulfillment'),
      nav('พิมพ์ใบปะหน้า', '/fulfillment/print'),
      nav('การเงินผู้ขาย', '/seller/finance'),
      nav('จ่ายเงินผู้ขาย', '/seller/payout'),
      nav('ศูนย์จ่ายเงิน', '/payout-center'),
      nav('องค์กร', '/corporate'),
      nav('AI Co-pilot', '/creator/co-pilot'),
      nav('สร้างคอร์ส', '/builder'),
      param('แก้ไขคอร์ส', '/courses/[id]/builder'),
    ],
  },
  {
    id: 'admin',
    title: 'แอดมิน HQ / การเงิน / ปฏิบัติการ',
    shortTitle: 'แอดมิน HQ',
    subtitle: 'Admin HQ / Finance / Operations',
    tone: 'rose',
    icon: 'M12 3l7 4v5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V7zM12 8v4M12 15h.01',
    links: [
      nav('ผู้ใช้', '/admin/users'),
      nav('คิว KYC', '/admin/kyc-queue'),
      nav('KYC', '/admin/kyc'),
      nav('วิเคราะห์', '/admin/analytics'),
      nav('เคลียริง', '/admin/finance/clearing'),
      nav('กระทบยอด', '/admin/reconciliation'),
      nav('บันทึกตรวจสอบ', '/dashboard/audit-logs'),
      nav('จัดการพื้นที่เก็บ', '/dashboard/storage-management'),
      nav('บัญชีรับเงิน', '/finance/receiving-banks'),
      nav('ตรวจสลิป', '/finance/slip-review'),
      nav('ศูนย์เคลียริงกลาง', '/financial-clearinghouse'),
      nav('พิมพ์ใบปะหน้า', '/fulfillment/batch-print'),
      nav('ตรวจเนื้อหา', '/moderation'),
      nav('การแจ้งเตือน', '/notifications'),
      nav('Tenant', '/super-admin/tenants'),
      param('ตรวจผู้ใช้ 360', '/users/[id]/inspector'),
      nav('HR Dashboard', '/hr-dashboard'),
    ],
  },
  {
    id: 'public',
    title: 'สาธารณะ',
    shortTitle: 'สาธารณะ',
    subtitle: 'Public',
    tone: 'slate',
    icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3.5 3 14 0 18M12 3c-3 3.5-3 14 0 18',
    links: [param('ตรวจใบรับรอง', '/verify/certificate/[certificateNo]')],
  },
];

/** Total routes represented by the hub (used by the contract test). */
export const HUB_LINK_COUNT = HUB_SECTIONS.reduce((sum, section) => sum + section.links.length, 0);
