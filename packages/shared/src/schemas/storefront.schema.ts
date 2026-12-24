// SSOT Phase 010 §3.1 — Storefront feed & multi-format PDP Zod domain contract
// Canonical: packages/shared/src/schemas/storefront.schema.ts
// (legacy src/shared/schemas/storefront.schema.ts)
// Zero-redundant policy: ProductTypeEnum owned by ./sdid-contract; re-exported type only via barrel.
import { z } from 'zod';
import { ProductTypeEnum } from './sdid-contract';

export const StorefrontBannerSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  imageUrl: z.string().url(),
  targetUrl: z.string().default('/'),
  displayOrder: z.number().int().default(0),
});
export type StorefrontBanner = z.infer<typeof StorefrontBannerSchema>;

export const CategoryQuickLinkSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  productCount: z.number().int().nonnegative().default(0),
});
export type CategoryQuickLink = z.infer<typeof CategoryQuickLinkSchema>;

// ---------------------------------------------------------------------------
// Offer policy (1P_PLATFORM / 3P_BRAND / 3P_CREATOR)
// The backend is the single source of truth for the badge assigned to a card;
// the client only renders the code + label it receives.
// ---------------------------------------------------------------------------
export const OfferBadgeEnum = z.enum(['1P_PLATFORM', '3P_BRAND', '3P_CREATOR']);
export type OfferBadge = z.infer<typeof OfferBadgeEnum>;

export const OfferPolicySchema = z.object({
  badge: OfferBadgeEnum,
  label: z.string(),
  platformOwned: z.boolean(),
});
export type OfferPolicy = z.infer<typeof OfferPolicySchema>;

const OFFER_POLICIES: Record<OfferBadge, OfferPolicy> = {
  '1P_PLATFORM': { badge: '1P_PLATFORM', label: 'Omni-Apex Official', platformOwned: true },
  '3P_BRAND': { badge: '3P_BRAND', label: 'Verified Brand Partner', platformOwned: false },
  '3P_CREATOR': { badge: '3P_CREATOR', label: 'Independent Creator', platformOwned: false },
};

/** Resolve the offer policy for a seller role (server-side SSOT). */
export function resolveOfferPolicy(seller?: {
  role?: string | null;
  hasMerchantProfile?: boolean | null;
} | null): OfferPolicy {
  if (!seller || !seller.role) return OFFER_POLICIES['1P_PLATFORM'];
  if (['SUPER_ADMIN', 'FINANCE_ADMIN', 'CONTENT_MODERATOR', 'SUPPORT_STAFF'].includes(seller.role)) {
    return OFFER_POLICIES['1P_PLATFORM'];
  }
  if (seller.role === 'SELLER') {
    return seller.hasMerchantProfile ? OFFER_POLICIES['3P_BRAND'] : OFFER_POLICIES['3P_CREATOR'];
  }
  if (seller.role === 'INSTRUCTOR') return OFFER_POLICIES['3P_CREATOR'];
  return OFFER_POLICIES['3P_CREATOR'];
}

export const ProductCardSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  slug: z.string(),
  coverImageUrl: z.string().url(),
  productType: ProductTypeEnum,
  price: z.number().positive(),
  discountPrice: z.number().positive().nullable(),
  /** Server-computed payable price (never recomputed on the client). */
  netPrice: z.number().positive().nullable().default(null),
  /** Server-computed discount percentage 0-100. */
  discountPercent: z.number().int().min(0).max(100).default(0),
  rating: z.number().min(0).max(5).default(5.0),
  soldCount: z.number().int().nonnegative().default(0),
  isBestseller: z.boolean().default(false),
  // Commerce card metadata (additive, defaults keep legacy payloads valid).
  authorName: z.string().nullable().default(null),
  offerBadge: OfferBadgeEnum.default('1P_PLATFORM'),
  offerLabel: z.string().default('Omni-Apex Official'),
  isNew: z.boolean().default(false),
  hasFreePreview: z.boolean().default(false),
  totalPages: z.number().int().positive().nullable().default(null),
  previewPages: z.number().int().nonnegative().nullable().default(null),
  totalLessons: z.number().int().nonnegative().nullable().default(null),
  totalHours: z.number().nonnegative().nullable().default(null),
});
export type ProductCard = z.infer<typeof ProductCardSchema>;

const PhysicalDetailCardSchema = z.object({
  isbn: z.string().nullable(),
  weightGrams: z.number().int().nonnegative(),
  stockQty: z.number().int().nonnegative(),
});

const EbookDetailCardSchema = z.object({
  totalPages: z.number().int().positive(),
  previewPages: z.number().int().nonnegative(),
});

const CourseLessonCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  durationSec: z.number().int().nonnegative(),
  isPreview: z.boolean(),
});

const CourseSectionCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  lessons: z.array(CourseLessonCardSchema),
});

const CourseDetailCardSchema = z.object({
  totalHours: z.number().nonnegative(),
  totalLessons: z.number().int().nonnegative(),
  sections: z.array(CourseSectionCardSchema),
});

export const ProductDetailSchema = ProductCardSchema.extend({
  description: z.string(),
  sellerId: z.string().uuid(),
  sellerName: z.string(),
  sellerAvatarUrl: z.string().url().nullable(),
  physicalDetail: PhysicalDetailCardSchema.nullable(),
  ebookDetail: EbookDetailCardSchema.nullable(),
  courseDetail: CourseDetailCardSchema.nullable(),
});
export type ProductDetail = z.infer<typeof ProductDetailSchema>;

// ---------------------------------------------------------------------------
// Home storefront sections (8 category groups, backend-driven)
// ---------------------------------------------------------------------------
export const STOREFRONT_SECTION_IDS = [
  'bestselling-ebooks',
  'featured-courses',
  'value-bundles',
  'tech-ai-coding',
  'business-sales-real-estate',
  'psychology-growth',
  'new-releases',
  'free-preview',
] as const;

export const StorefrontSectionIdSchema = z.enum(STOREFRONT_SECTION_IDS);
export type StorefrontSectionId = z.infer<typeof StorefrontSectionIdSchema>;

export const StorefrontSectionSchema = z.object({
  id: StorefrontSectionIdSchema,
  title: z.string(),
  subtitle: z.string().default(''),
  icon: z.string().default('book'),
  items: z.array(ProductCardSchema).default([]),
});
export type StorefrontSection = z.infer<typeof StorefrontSectionSchema>;

export const StorefrontFeedSchema = z.object({
  banners: z.array(StorefrontBannerSchema),
  categories: z.array(CategoryQuickLinkSchema),
  featuredProducts: z.array(ProductCardSchema),
  bestsellerProducts: z.array(ProductCardSchema),
  newReleases: z.array(ProductCardSchema),
  sections: z.array(StorefrontSectionSchema).default([]),
});
export type StorefrontFeed = z.infer<typeof StorefrontFeedSchema>;

// ---------------------------------------------------------------------------
// Public Trust & Payment Safety payload (customer-safe, PDPA-masked)
// ---------------------------------------------------------------------------
export const StorefrontComplianceBadgeSchema = z.object({
  key: z.string(),
  label: z.string(),
  active: z.boolean(),
  detail: z.string().default(''),
});
export type StorefrontComplianceBadge = z.infer<typeof StorefrontComplianceBadgeSchema>;

export const StorefrontSlipStatsSchema = z.object({
  policyCode: z.literal('HR-06'),
  shortfallTolerancePct: z.number(),
  hr06Label: z.string(),
  totalChecked: z.number().int().nonnegative(),
  autoApproved: z.number().int().nonnegative(),
  graceApproved: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  autoApprovalRate: z.number().min(0).max(100).nullable(),
  avgVerificationLabel: z.string(),
  verifyBudgetMs: z.number().int().nonnegative(),
  updatedAt: z.string(),
});
export type StorefrontSlipStats = z.infer<typeof StorefrontSlipStatsSchema>;

export const StorefrontReceivingBankSchema = z.object({
  id: z.string(),
  bankCode: z.string(),
  bankName: z.string(),
  maskedAccountNumber: z.string(),
  accountNameTh: z.string(),
  promptPayIdMasked: z.string().nullable(),
  isPrimary: z.boolean(),
});
export type StorefrontReceivingBank = z.infer<typeof StorefrontReceivingBankSchema>;

export const StorefrontTrustSchema = z.object({
  tenantId: z.string(),
  liveCompliance: z.object({
    status: z.string(),
    checkedAt: z.string(),
    badges: z.array(StorefrontComplianceBadgeSchema),
    checks: z.object({
      database: z.boolean(),
      redis: z.boolean(),
      r2: z.boolean(),
    }),
  }),
  slipApproval: StorefrontSlipStatsSchema,
  receivingBanks: z.object({
    activeCount: z.number().int().nonnegative(),
    syncedAt: z.string(),
    accounts: z.array(StorefrontReceivingBankSchema),
  }),
});
export type StorefrontTrust = z.infer<typeof StorefrontTrustSchema>;

/** Effective price (discount wins when below price); satang-safe integer math. */
export function effectivePrice(card: Pick<ProductCard, 'price' | 'discountPrice'>): number {
  if (card.discountPrice !== null && card.discountPrice < card.price) return card.discountPrice;
  return card.price;
}

/** Discount percent 0-100 (0 when no valid discount). */
export function discountPercent(card: Pick<ProductCard, 'price' | 'discountPrice'>): number {
  if (card.discountPrice === null || card.discountPrice >= card.price || card.price <= 0) return 0;
  return Math.round((1 - card.discountPrice / card.price) * 100);
}
