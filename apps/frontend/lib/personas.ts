// SSOT — Three persona frontends (Client / Creator / Admin).
// Canonical: apps/frontend/lib/personas.ts
// - Navigation maps cover every static route in the 92-route inventory.
// - Dynamic routes are intentionally not rendered as dead links; they are
//   reached from their parent list/detail pages with real parameters.
import { personaHeaderValue, type PersonaId } from './persona-routes';

export type { PersonaId } from './persona-routes';
export {
  normalizePersona,
  personaForRole,
  personaHeaderValue,
  personaHomePath,
  personaLoginPath,
  personaRouteOwner,
  personaSignupPath,
  roleAllowedForPersona,
  isAdminRole,
  isPublicPersonaRoute,
  PERSONA_IDS,
} from './persona-routes';

export interface PersonaNavLink {
  label: string;
  href: string;
}

export interface PersonaNavGroup {
  id: string;
  title: string;
  links: PersonaNavLink[];
}

export interface PersonaDefinition {
  id: PersonaId;
  name: string;
  nameTh: string;
  tagline: string;
  home: string;
  loginPath: string;
  signupPath: string;
  personaHeader: string;
  defaultRole: string;
  roles: string[];
  nav: PersonaNavGroup[];
}

export const PERSONA_DEFINITIONS: Record<PersonaId, PersonaDefinition> = {
  CLIENT: {
    id: 'CLIENT',
    name: 'Client',
    nameTh: 'นักอ่าน / ผู้เรียน',
    tagline: 'ค้นหา ซื้อ เรียน และดูแลสิทธิ์ของคุณในที่เดียว',
    home: '/storefront',
    loginPath: '/login/client',
    signupPath: '/signup/client',
    personaHeader: 'BUYER',
    defaultRole: 'MEMBER',
    roles: ['MEMBER'],
    nav: [
      {
        id: 'discovery',
        title: 'ร้านค้าและค้นหา',
        links: [
          { label: 'หน้าร้าน', href: '/storefront' },
          { label: 'แคตตาล็อก', href: '/catalog' },
          { label: 'ค้นหา', href: '/search' },
          { label: 'แนะนำสำหรับคุณ', href: '/recommendations' },
          { label: 'Flash Sale', href: '/flash-sale' },
          { label: 'แคมเปญ', href: '/campaigns' },
          { label: 'แชร์', href: '/share' },
          { label: 'เปิดลิงก์', href: '/resolve' },
        ],
      },
      {
        id: 'checkout',
        title: 'ตะกร้าและชำระเงิน',
        links: [
          { label: 'ตะกร้า', href: '/cart' },
          { label: 'กู้ตะกร้า', href: '/cart/recover' },
          { label: 'ชำระเงิน', href: '/checkout' },
          { label: 'ที่อยู่จัดส่ง', href: '/checkout/address' },
          { label: 'แนบสลิป', href: '/checkout/slip-upload' },
          { label: 'กระเป๋าเงิน', href: '/wallet' },
        ],
      },
      {
        id: 'learning',
        title: 'คลังและบทเรียน',
        links: [
          { label: 'คลังของฉัน', href: '/library' },
          { label: 'คำสั่งซื้อ', href: '/orders' },
          { label: 'ช่วยเหลือ', href: '/support' },
          { label: 'ข้อพิพาท', href: '/dispute' },
        ],
      },
      {
        id: 'profile',
        title: 'โปรไฟล์และสิทธิพิเศษ',
        links: [
          { label: 'โปรไฟล์', href: '/profile' },
          { label: 'ยืนยัน KYC', href: '/profile/kyc' },
          { label: 'พันธมิตร', href: '/affiliate' },
          { label: 'กิจกรรม/แต้ม', href: '/gamification' },
          { label: 'กลุ่มเรียน', href: '/squads' },
          { label: 'ความปลอดภัย', href: '/security/unusual-activity' },
          { label: 'ภาษี', href: '/tax' },
          { label: 'B2B Claim', href: '/b2b/claim' },
          { label: 'ส่งของขวัญ', href: '/gift/send' },
          { label: 'รับของขวัญ', href: '/gift/claim' },
        ],
      },
      {
        id: 'system',
        title: 'บัญชีและระบบ',
        links: [
          { label: 'ความยินยอม PDPA', href: '/consent' },
          { label: 'สถานะระบบ', href: '/maintenance' },
        ],
      },
    ],
  },
  CREATOR: {
    id: 'CREATOR',
    name: 'Creator',
    nameTh: 'ผู้สร้าง / ผู้ขาย',
    tagline: 'สตูดิโอสร้างคอร์ส จัดการสต็อก fulfillment และการเงินอย่างโปร่งใส',
    home: '/merchant',
    loginPath: '/login/creator',
    signupPath: '/signup/creator',
    personaHeader: 'CREATOR',
    defaultRole: 'SELLER',
    roles: ['SELLER', 'INSTRUCTOR'],
    nav: [
      {
        id: 'merchant',
        title: 'Merchant Hub',
        links: [
          { label: 'ภาพรวมร้าน', href: '/merchant' },
          { label: 'สินค้า', href: '/merchant/products' },
          { label: 'คำสั่งซื้อ', href: '/merchant/orders' },
          { label: 'วิเคราะห์', href: '/merchant/analytics' },
          { label: 'การจ่ายเงิน', href: '/merchant/payouts' },
          { label: 'สตูดิโอ HLS', href: '/merchant/studio' },
        ],
      },
      {
        id: 'studio',
        title: 'สร้างเนื้อหา',
        links: [
          { label: 'Course Builder', href: '/builder' },
          { label: 'AI Co-Pilot', href: '/creator/co-pilot' },
          { label: 'อุทธรณ์ผู้สร้าง', href: '/creator/appeals' },
          { label: 'KYC ผู้สร้าง', href: '/creator/kyc' },
        ],
      },
      {
        id: 'operations',
        title: 'คลังสินค้าและจัดส่ง',
        links: [
          { label: 'คลังสินค้า', href: '/inventory' },
          { label: 'สต็อกหลายรายการ', href: '/inventory/batch' },
          { label: 'ป้ายสินค้า', href: '/inventory/labels' },
          { label: 'จัดส่ง', href: '/fulfillment' },
          { label: 'พิมพ์ใบปะหน้า', href: '/fulfillment/print' },
          { label: 'องค์กร B2B', href: '/corporate' },
        ],
      },
      {
        id: 'finance',
        title: 'การเงินและภาษี',
        links: [
          { label: 'การเงินผู้ขาย', href: '/seller/finance' },
          { label: 'จ่ายเงินผู้ขาย', href: '/seller/payout' },
          { label: 'ศูนย์จ่ายเงิน', href: '/payout-center' },
        ],
      },
      {
        id: 'client',
        title: 'ไปยังหน้าร้าน',
        links: [
          { label: 'Storefront', href: '/storefront' },
          { label: 'คลังของฉัน', href: '/library' },
        ],
      },
    ],
  },
  ADMIN: {
    id: 'ADMIN',
    name: 'Admin HQ',
    nameTh: 'ผู้ดูแล / Tenant HQ',
    tagline: 'ศูนย์ควบคุมองค์กร KYC การเงิน ความเสี่ยง และ audit trail แบบตรวจสอบได้',
    home: '/admin',
    loginPath: '/login/admin',
    signupPath: '/signup/admin',
    personaHeader: 'ADMIN',
    defaultRole: 'SUPER_ADMIN',
    roles: ['SUPER_ADMIN', 'FINANCE_ADMIN', 'CONTENT_MODERATOR', 'SUPPORT_STAFF'],
    nav: [
      {
        id: 'hq',
        title: 'HQ Dashboard',
        links: [
          { label: 'ศูนย์บัญชาการ HQ', href: '/admin' },
          { label: 'วิเคราะห์องค์กร', href: '/admin/analytics' },
          { label: 'ผู้ใช้ทั้งหมด', href: '/admin/users' },
          { label: 'HR Dashboard', href: '/hr-dashboard' },
          { label: 'Tenants', href: '/super-admin/tenants' },
        ],
      },
      {
        id: 'governance',
        title: 'กำกับดูแลเนื้อหาและ KYC',
        links: [
          { label: 'คิว KYC', href: '/admin/kyc-queue' },
          { label: 'KYC Center', href: '/admin/kyc' },
          { label: 'Moderation', href: '/moderation' },
          { label: 'Notifications', href: '/notifications' },
          { label: 'Sandbox', href: '/sandbox' },
        ],
      },
      {
        id: 'finance',
        title: 'การเงินและเคลียร์ริ่ง',
        links: [
          { label: 'Clearing', href: '/admin/finance/clearing' },
          { label: 'ตรวจสลิป', href: '/finance/slip-review' },
          { label: 'Financial Clearinghouse', href: '/financial-clearinghouse' },
          { label: 'บัญชีรับเงิน', href: '/finance/receiving-banks' },
          { label: 'กระทบยอด', href: '/admin/reconciliation' },
        ],
      },
      {
        id: 'operations',
        title: 'ปฏิบัติการและระบบ',
        links: [
          { label: 'พิมพ์ใบปะหน้าแบบกลุ่ม', href: '/fulfillment/batch-print' },
          { label: 'Audit Logs', href: '/dashboard/audit-logs' },
          { label: 'Storage Management', href: '/dashboard/storage-management' },
        ],
      },
      {
        id: 'public',
        title: 'มุมมองลูกค้า / ผู้สร้าง',
        links: [
          { label: 'Storefront', href: '/storefront' },
          { label: 'Merchant Workspace', href: '/merchant' },
          { label: 'ข้อพิพาท', href: '/dispute' },
        ],
      },
    ],
  },
};

export const PERSONA_LIST: PersonaDefinition[] = [
  PERSONA_DEFINITIONS.CLIENT,
  PERSONA_DEFINITIONS.CREATOR,
  PERSONA_DEFINITIONS.ADMIN,
];

export interface PersonaContextHeaders {
  'X-Persona-Type': string;
  'X-2FA-Verified': string;
  'X-Locale': string;
  'X-Currency': string;
  'X-Country': string;
  'X-Idempotency-Key': string;
}

/** Build the mandatory 6 context headers for persona requests/mutations. */
export function buildPersonaContextHeaders(
  persona: PersonaId,
  overrides: Partial<{
    twoFactorVerified: boolean;
    locale: string;
    currency: string;
    country: string;
    idempotencyKey: string;
  }> = {},
): PersonaContextHeaders {
  let key = overrides.idempotencyKey;
  if (!key) {
    try {
      key =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `idem-${crypto.randomUUID()}`
          : `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    } catch {
      key = `idem-${Date.now().toString(36)}`;
    }
  }
  return {
    'X-Persona-Type': personaHeaderValue(persona),
    'X-2FA-Verified': overrides.twoFactorVerified ? 'true' : 'false',
    'X-Locale': overrides.locale ?? 'th-TH',
    'X-Currency': overrides.currency ?? 'THB',
    'X-Country': overrides.country ?? 'TH',
    'X-Idempotency-Key': key,
  };
}
