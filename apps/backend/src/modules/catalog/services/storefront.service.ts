// SSOT Phase 010 §5.2 — Storefront high-performance service (Redis 5-min feed cache, <20ms)
// Canonical: apps/backend/src/modules/catalog/services/storefront.service.ts
// (legacy src/backend/modules/catalog/services/storefront.service.ts)
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { RedisClusterService } from '../../../infra/redis/redis-cluster.service';
import {
  CategoryQuickLinkSchema,
  ProductCardSchema,
  StorefrontBannerSchema,
  StorefrontFeedSchema,
  StorefrontSectionSchema,
  discountPercent,
  effectivePrice,
  resolveOfferPolicy,
  type ProductCard,
  type ProductDetail,
  type OfferBadge,
  type StorefrontFeed,
  type StorefrontSection,
  type StorefrontSectionId,
} from '@repo/shared';

const FEED_TTL_SEC = 300;
const FEED_LIMIT = 10;
const SECTION_LIMIT = 8;
const POOL_LIMIT = 60;
export const BESTSELLER_THRESHOLD = 50;

const CARD_SELECT = {
  id: true,
  title: true,
  slug: true,
  description: true,
  coverImageUrl: true,
  productType: true,
  price: true,
  discountPrice: true,
  ratingAverage: true,
  reviewCount: true,
  soldCount: true,
  isFeatured: true,
  createdAt: true,
  sellerId: true,
  ebookDetail: { select: { totalPages: true, previewPages: true } },
  courseDetail: {
    select: {
      totalHours: true,
      sections: {
        select: {
          lessons: { select: { durationSec: true, isPreview: true } },
        },
      },
    },
  },
  categories: {
    select: { category: { select: { slug: true, name: true } } },
  },
  tags: {
    select: { tag: { select: { name: true } } },
  },
} as const;

const DETAIL_INCLUDE = {
  physicalDetail: { select: { isbn: true, weightGrams: true, stockQty: true } },
  ebookDetail: { select: { totalPages: true, previewPages: true } },
  courseDetail: {
    select: {
      totalHours: true,
      sections: {
        select: {
          id: true,
          title: true,
          lessons: { select: { id: true, title: true, durationSec: true, isPreview: true } },
        },
        orderBy: { sectionOrder: 'asc' as const },
      },
    },
  },
} as const;

type CardRow = {
  id: string;
  title: string;
  slug: string;
  coverImageUrl: string;
  productType: string;
  price: unknown;
  discountPrice: unknown | null;
  ratingAverage: unknown;
  soldCount: number;
  // Optional discovery metadata (absent on legacy/fake rows).
  description?: string | null;
  createdAt?: Date | string | null;
  isFeatured?: boolean | null;
  sellerId?: string | null;
  seller?: {
    displayName?: string | null;
    role?: string | null;
    merchantProfile?: { id?: string | null } | null;
  } | null;
  ebookDetail?: { totalPages?: number | null; previewPages?: number | null } | null;
  courseDetail?: {
    totalHours?: unknown;
    sections?: Array<{ lessons?: Array<{ isPreview?: boolean; durationSec?: number }> }> | null;
  } | null;
  categories?: Array<{ category?: { slug?: string; name?: string } | null }> | null;
  tags?: Array<{ tag?: { name?: string } | null }> | null;
};

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  if (v !== null && typeof v === 'object' && 'toNumber' in (v as Record<string, unknown>)) {
    try {
      return (v as { toNumber(): number }).toNumber() ?? fallback;
    } catch {
      return fallback;
    }
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const NEW_RELEASE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function isNewRelease(createdAt: Date | string | null | undefined, now = Date.now()): boolean {
  if (!createdAt) return false;
  const time = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime();
  if (!Number.isFinite(time)) return false;
  return now - time <= NEW_RELEASE_WINDOW_MS;
}

/** Map a stripped Prisma row to a validated ProductCard (throws on contract drift). */
export function toProductCard(row: CardRow): ProductCard {
  const price = toNum(row.price);
  const discountPrice =
    row.discountPrice === null || row.discountPrice === undefined
      ? null
      : toNum(row.discountPrice);
  const net = effectivePrice({ price, discountPrice } as Pick<ProductCard, 'price' | 'discountPrice'>);
  const discountPct = discountPercent({
    price,
    discountPrice,
  } as Pick<ProductCard, 'price' | 'discountPrice'>);
  const policy = resolveOfferPolicy({
    role: row.seller?.role ?? null,
    hasMerchantProfile: !!row.seller?.merchantProfile?.id,
  });

  const totalPages = row.ebookDetail?.totalPages ?? null;
  const previewPages = row.ebookDetail?.previewPages ?? null;
  const lessonSections = row.courseDetail?.sections ?? [];
  const lessons = lessonSections.flatMap((section) => section.lessons ?? []);
  const totalLessons = lessons.length > 0 ? lessons.length : null;
  const totalHoursRaw = row.courseDetail?.totalHours;
  const totalHours =
    totalHoursRaw === null || totalHoursRaw === undefined ? null : toNum(totalHoursRaw);
  const hasFreePreview =
    (previewPages !== null && previewPages > 0) ||
    lessons.some((lesson) => lesson.isPreview === true);

  const parsed = ProductCardSchema.safeParse({
    id: row.id,
    title: row.title,
    slug: row.slug,
    coverImageUrl: row.coverImageUrl,
    productType: row.productType,
    price,
    discountPrice,
    netPrice: net > 0 ? net : null,
    discountPercent: discountPct,
    rating: toNum(row.ratingAverage, 5.0),
    soldCount: row.soldCount ?? 0,
    isBestseller: (row.soldCount ?? 0) >= BESTSELLER_THRESHOLD,
    authorName: row.seller?.displayName ?? null,
    offerBadge: policy.badge,
    offerLabel: policy.label,
    isNew: isNewRelease(row.createdAt),
    hasFreePreview,
    totalPages: totalPages && totalPages > 0 ? totalPages : null,
    previewPages: previewPages !== null && previewPages >= 0 ? previewPages : null,
    totalLessons,
    totalHours,
  });
  if (!parsed.success) throw new BadRequestException('Product card contract drift');
  return parsed.data;
}

// ---------------------------------------------------------------------------
// 8 home storefront sections — derived from real catalog rows (no fake data)
// ---------------------------------------------------------------------------
const SECTION_META: Record<StorefrontSectionId, { title: string; subtitle: string; icon: string }> = {
  'bestselling-ebooks': {
    title: 'E-Book ขายดี',
    subtitle: 'ปกหนังสือที่ผู้อ่านเลือกมากที่สุด',
    icon: 'ebook',
  },
  'featured-courses': {
    title: 'คอร์สออนไลน์ยอดนิยม',
    subtitle: 'เรียนกับผู้สอนตัวจริง พร้อมตัวอย่างบทเรียน',
    icon: 'course',
  },
  'value-bundles': {
    title: 'ชุดสุดคุ้ม',
    subtitle: 'รวม E-Book + คอร์สในราคาที่ระบบคำนวณให้',
    icon: 'bundle',
  },
  'tech-ai-coding': {
    title: 'สายเทคโนโลยี & AI',
    subtitle: 'คู่มือและคอร์สลงมือทำจริง',
    icon: 'code',
  },
  'business-sales-real-estate': {
    title: 'ธุรกิจ การตลาด & อสังหาฯ',
    subtitle: 'กลยุทธ์สำหรับการเติบโต',
    icon: 'briefcase',
  },
  'psychology-growth': {
    title: 'จิตวิทยา & พัฒนาตัวเอง',
    subtitle: 'NLP, Mindset และ Productivity',
    icon: 'mind',
  },
  'new-releases': {
    title: 'มาใหม่ประจำเดือน',
    subtitle: 'อัปเดตล่าสุดจากร้านค้า',
    icon: 'spark',
  },
  'free-preview': {
    title: 'เรียนฟรี / ทดลองอ่าน',
    subtitle: 'ลองอ่านและดูตัวอย่างก่อนตัดสินใจ',
    icon: 'gift',
  },
};

const TECH_PATTERN =
  /(?:\bai\b|prompt|nestjs|typescript|next\.?js|liff|programming|coding|developer|fullstack|backend|frontend|\bapi\b|cloud|tech|เทคโนโลยี|เขียนโปรแกรม|โค้ด|นักพัฒนา)/i;
const BUSINESS_PATTERN =
  /(business|sales|marketing|real estate|strategy|finance|investment|e-?commerce|ธุรกิจ|การตลาด|ขาย|อสังหา|การเงิน|ลงทุน|กลยุทธ์|นายหน้า)/i;
const GROWTH_PATTERN =
  /(psychology|mindset|productivity|\bnlp\b|personal growth|habit|leadership|confidence|จิตวิทยา|พัฒนาตัวเอง|สมาธิ|นิสัย|ภาวะผู้นำ|ความเชื่อมั่น)/i;

function rowText(row: CardRow): string {
  const parts: string[] = [row.title ?? '', row.description ?? ''];
  for (const map of row.categories ?? []) {
    if (map.category?.name) parts.push(map.category.name);
    if (map.category?.slug) parts.push(map.category.slug);
  }
  for (const map of row.tags ?? []) {
    if (map.tag?.name) parts.push(map.tag.name);
  }
  return parts.join(' ').toLowerCase();
}

function createdAtTime(row: CardRow): number {
  if (!row.createdAt) return 0;
  const value = row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt);
  const time = value.getTime();
  return Number.isFinite(time) ? time : 0;
}

/** Build the 8 backend-owned sections from a real catalog pool. */
export function buildStorefrontSections(rows: CardRow[]): StorefrontSection[] {
  const entries: Array<{ card: ProductCard; row: CardRow; text: string }> = [];
  for (const row of rows) {
    try {
      entries.push({ card: toProductCard(row), row, text: rowText(row) });
    } catch {
      // Skip malformed rows (availability over strictness on discovery path).
    }
  }

  const pick = (
    id: StorefrontSectionId,
    predicate: (entry: { card: ProductCard; row: CardRow; text: string }) => boolean,
    sort: (a: { card: ProductCard; row: CardRow }, b: { card: ProductCard; row: CardRow }) => number,
  ): StorefrontSection => ({
    id,
    ...SECTION_META[id],
    items: entries
      .filter(predicate)
      .sort((a, b) => sort({ card: a.card, row: a.row }, { card: b.card, row: b.row }))
      .slice(0, SECTION_LIMIT)
      .map((entry) => entry.card),
  });

  const bySales = (
    a: { card: ProductCard },
    b: { card: ProductCard },
  ): number => b.card.soldCount - a.card.soldCount || b.card.rating - a.card.rating;

  return [
    pick('bestselling-ebooks', (e) => e.card.productType === 'EBOOK', bySales),
    pick(
      'featured-courses',
      (e) => e.card.productType === 'ELEARNING_COURSE',
      (a, b) =>
        Number(!!b.row.isFeatured) - Number(!!a.row.isFeatured) ||
        b.card.soldCount - a.card.soldCount,
    ),
    pick(
      'value-bundles',
      (e) => e.card.productType === 'HYBRID_BUNDLE',
      (a, b) => b.card.discountPercent - a.card.discountPercent || bySales(a, b),
    ),
    pick('tech-ai-coding', (e) => TECH_PATTERN.test(e.text), bySales),
    pick('business-sales-real-estate', (e) => BUSINESS_PATTERN.test(e.text), bySales),
    pick('psychology-growth', (e) => GROWTH_PATTERN.test(e.text), bySales),
    pick(
      'new-releases',
      () => true,
      (a, b) => createdAtTime(b.row) - createdAtTime(a.row) || bySales(a, b),
    ),
    pick('free-preview', (e) => e.card.hasFreePreview, bySales),
  ];
}

function normalizeCachedFeed(raw: string): StorefrontFeed | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StorefrontFeed> | null;
    if (!parsed || !Array.isArray(parsed.sections)) return null;
    return StorefrontFeedSchema.parse(parsed);
  } catch {
    return null;
  }
}

@Injectable()
export class StorefrontService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisClusterService,
  ) {}

  private feedKey(tenantId: string): string {
    return `storefront:feed:${tenantId}`;
  }

  /**
   * Public storefront callers pass the tenant slug (`default`) while catalog
   * rows store the tenant UUID. Accept either identifier; unknown values are
   * passed through unchanged (legacy behaviour).
   */
  /**
   * Product rows carry `sellerId` only (no Prisma relation); load seller
   * display/role/merchant info in one batch for offer-policy resolution.
   */
  private async loadSellerMap(
    rows: CardRow[],
  ): Promise<
    Map<
      string,
      {
        displayName?: string | null;
        role?: string | null;
        merchantProfile?: { id?: string | null } | null;
      }
    >
  > {
    const ids = [...new Set(rows.map((row) => row.sellerId).filter((id): id is string => !!id))];
    const map = new Map<
      string,
      {
        displayName?: string | null;
        role?: string | null;
        merchantProfile?: { id?: string | null } | null;
      }
    >();
    if (ids.length === 0) return map;
    const userApi = (this.prisma as unknown as {
      user?: {
        findMany?: (args: unknown) => Promise<
          Array<{
            id: string;
            displayName?: string | null;
            role?: string | null;
            merchantProfile?: { id?: string | null } | null;
          }>
        >;
      };
    }).user;
    if (!userApi?.findMany) return map;
    const users = await userApi
      .findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          displayName: true,
          role: true,
          merchantProfile: { select: { id: true } },
        },
      })
      .catch(() => []);
    for (const user of users) {
      map.set(user.id, {
        displayName: user.displayName,
        role: user.role,
        merchantProfile: user.merchantProfile,
      });
    }
    return map;
  }

  private withSellers(rows: CardRow[], sellers: Map<string, { displayName?: string | null; role?: string | null; merchantProfile?: { id?: string | null } | null }>): CardRow[] {
    if (sellers.size === 0) return rows;
    return rows.map((row) => ({
      ...row,
      seller: row.seller ?? (row.sellerId ? sellers.get(row.sellerId) ?? null : null),
    }));
  }

  private async resolveTenantId(identifier: string): Promise<string> {
    const tenantApi = (this.prisma as unknown as {
      tenant?: { findUnique: (args: unknown) => Promise<{ id: string } | null> };
    }).tenant;
    if (!tenantApi) return identifier;
    const byId = await tenantApi.findUnique({ where: { id: identifier } }).catch(() => null);
    if (byId) return byId.id;
    const bySlug = await tenantApi.findUnique({ where: { slug: identifier } }).catch(() => null);
    return bySlug?.id ?? identifier;
  }

  /** Tenant feed: banners + categories + featured/bestsellers/new + 8 sections (parallel, cached 5 min). */
  async getFeedByTenant(tenantId: string): Promise<StorefrontFeed> {
    if (!tenantId?.trim()) throw new BadRequestException('Missing tenant id');
    tenantId = await this.resolveTenantId(tenantId);
    const cached = await this.redis.get(this.feedKey(tenantId)).catch(() => null);
    if (cached) {
      const parsed = normalizeCachedFeed(cached);
      if (parsed) return parsed;
    }

    const client = this.prisma as unknown as Record<string, unknown>;
    const bannerApi = client['banner'] as
      | { findMany: (args: unknown) => Promise<Array<Record<string, unknown>>> }
      | undefined;
    const categoryApi = client['category'] as
      | { findMany: (args: unknown) => Promise<Array<Record<string, unknown>>> }
      | undefined;

    const [bannersRaw, featuredRaw, bestsellerRaw, newRaw, poolRaw, categoriesRaw] = await Promise.all([
      bannerApi
        ? bannerApi
            .findMany({
              where: { tenantId, isActive: true },
              orderBy: { displayOrder: 'asc' },
              take: FEED_LIMIT,
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.product
        .findMany({
          where: { isPublished: true, deletedAt: null, isFeatured: true, tenantId },
          select: CARD_SELECT,
          orderBy: { createdAt: 'desc' },
          take: FEED_LIMIT,
        })
        .catch(() => []),
      this.prisma.product
        .findMany({
          where: { isPublished: true, deletedAt: null, tenantId },
          select: CARD_SELECT,
          orderBy: { soldCount: 'desc' },
          take: FEED_LIMIT,
        })
        .catch(() => []),
      this.prisma.product
        .findMany({
          where: { isPublished: true, deletedAt: null, tenantId },
          select: CARD_SELECT,
          orderBy: { createdAt: 'desc' },
          take: FEED_LIMIT,
        })
        .catch(() => []),
      this.prisma.product
        .findMany({
          where: { isPublished: true, deletedAt: null, tenantId },
          select: CARD_SELECT,
          orderBy: { soldCount: 'desc' },
          take: POOL_LIMIT,
        })
        .catch(() => []),
      categoryApi
        ? categoryApi.findMany({ where: { tenantId }, take: 8 }).catch(() => [])
        : Promise.resolve([]),
    ]);

    const sellerRows = [
      ...(featuredRaw as unknown as CardRow[]),
      ...(bestsellerRaw as unknown as CardRow[]),
      ...(newRaw as unknown as CardRow[]),
      ...(poolRaw as unknown as CardRow[]),
    ];
    const sellers = await this.loadSellerMap(sellerRows);
    const featuredRows = this.withSellers(featuredRaw as unknown as CardRow[], sellers);
    const bestsellerRows = this.withSellers(bestsellerRaw as unknown as CardRow[], sellers);
    const newRows = this.withSellers(newRaw as unknown as CardRow[], sellers);
    const poolRows = this.withSellers(poolRaw as unknown as CardRow[], sellers);

    // Resilient mapping: one malformed row must never kill the whole feed (availability
    // over strictness on the hot discovery path; drift still surfaces via contract tests).
    const safeCards = (rows: CardRow[]): ProductCard[] => {
      const out: ProductCard[] = [];
      for (const r of rows) {
        try {
          out.push(toProductCard(r));
        } catch {
          // skip malformed card
        }
      }
      return out;
    };
    const feed: StorefrontFeed = StorefrontFeedSchema.parse({
      banners: (bannersRaw as Array<Record<string, unknown>>)
        .map((b, i) => ({
          id: (b['id'] as string) ?? `banner-${i}`,
          title: (b['title'] as string) ?? '',
          imageUrl: b['imageUrl'] as string,
          targetUrl: (b['targetUrl'] as string) ?? '/',
          displayOrder: (b['displayOrder'] as number) ?? i,
        }))
        .filter((b) => StorefrontBannerSchema.safeParse(b).success),
      categories: (categoriesRaw as Array<Record<string, unknown>>)
        .map((c) => ({
          id: c['id'] as string,
          name: c['name'] as string,
          slug: c['slug'] as string,
          productCount: 0,
        }))
        .filter((c) => CategoryQuickLinkSchema.safeParse(c).success),
      featuredProducts: safeCards(featuredRows),
      bestsellerProducts: safeCards(bestsellerRows),
      newReleases: safeCards(newRows),
      sections: buildStorefrontSections(poolRows).filter((section) =>
        StorefrontSectionSchema.safeParse(section).success,
      ),
    });

    await this.redis.setex(this.feedKey(tenantId), FEED_TTL_SEC, JSON.stringify(feed)).catch(() => undefined);
    // Fire-and-forget impression event (analytics pipeline §7.1; never blocks the feed).
    await this.redis
      .publish('stream:storefront:impression', JSON.stringify({ tenantId, at: new Date().toISOString() }))
      .catch(() => undefined);
    return feed;
  }

  private pdpKey(slug: string, tenantId?: string): string {
    // Tenant-scoped key: prevents cross-tenant cache leakage (isolation guard).
    return `storefront:pdp:${tenantId ?? 'global'}:${slug}`;
  }

  /** Full PDP by slug with format-specific details + seller card (cached per tenant+slug). */
  async getProductBySlug(slug: string, tenantId?: string): Promise<ProductDetail> {
    if (!slug?.trim()) throw new BadRequestException('Missing product slug');
    const tenantKey = tenantId ? await this.resolveTenantId(tenantId) : undefined;
    const key = this.pdpKey(slug, tenantKey);
    const cached = await this.redis.get(key).catch(() => null);
    if (cached) return JSON.parse(cached) as ProductDetail;

    const product = await this.prisma.product
      .findUnique({ where: { slug }, include: DETAIL_INCLUDE })
      .catch(() => null) as
      | (Record<string, unknown> & {
          sellerId: string;
          description: string;
          isPublished: boolean;
          deletedAt: Date | null;
          tenantId: string | null;
          createdAt?: Date;
          ratingAverage?: unknown;
          soldCount?: number;
          courseDetail?: { totalHours: number; sections: Array<{ id: string; title: string; lessons: Array<{ id: string; title: string; durationSec: number; isPreview: boolean }> }> } | null;
          physicalDetail?: { isbn: string | null; weightGrams: number; stockQty: number } | null;
          ebookDetail?: { totalPages: number; previewPages: number } | null;
        })
      | null;
    if (!product || !product.isPublished || product.deletedAt) {
      throw new NotFoundException('Product not found or unavailable');
    }
    if (tenantKey && product.tenantId && product.tenantId !== tenantKey) {
      throw new NotFoundException('Product not found or unavailable');
    }

    const seller = await (this.prisma as unknown as { user?: { findUnique: (args: unknown) => Promise<{ displayName: string; avatarUrl: string | null; role?: string; merchantProfile?: { id: string } | null } | null> } }).user
      ?.findUnique({
        where: { id: product.sellerId as string },
        select: { displayName: true, avatarUrl: true, role: true, merchantProfile: { select: { id: true } } },
      })
      .catch(() => null);

    const sections = product.courseDetail?.sections ?? [];
    const detail: ProductDetail = {
      ...toProductCard({
        id: product['id'] as string,
        title: product['title'] as string,
        slug: product['slug'] as string,
        coverImageUrl: product['coverImageUrl'] as string,
        productType: product['productType'] as string,
        price: product['price'],
        discountPrice: (product['discountPrice'] as unknown) ?? null,
        ratingAverage: product['ratingAverage'] ?? 5.0,
        soldCount: (product['soldCount'] as number) ?? 0,
        createdAt: product.createdAt ?? null,
        description: product.description,
        seller: seller
          ? {
              displayName: seller.displayName,
              role: seller.role ?? null,
              merchantProfile: seller.merchantProfile ?? null,
            }
          : null,
        ebookDetail: product.ebookDetail
          ? { totalPages: product.ebookDetail.totalPages, previewPages: product.ebookDetail.previewPages }
          : null,
        courseDetail: product.courseDetail
          ? { totalHours: product.courseDetail.totalHours, sections: product.courseDetail.sections }
          : null,
      }),
      description: product.description,
      sellerId: product.sellerId,
      sellerName: seller?.displayName ?? 'Official Store',
      sellerAvatarUrl: seller?.avatarUrl ?? null,
      physicalDetail: product.physicalDetail
        ? {
            isbn: product.physicalDetail.isbn,
            weightGrams: product.physicalDetail.weightGrams,
            stockQty: product.physicalDetail.stockQty,
          }
        : null,
      ebookDetail: product.ebookDetail
        ? { totalPages: product.ebookDetail.totalPages, previewPages: product.ebookDetail.previewPages }
        : null,
      courseDetail: product.courseDetail
        ? {
            totalHours: product.courseDetail.totalHours,
            totalLessons: sections.reduce((n, s) => n + s.lessons.length, 0),
            sections: sections.map((s) => ({ id: s.id, title: s.title, lessons: s.lessons })),
          }
        : null,
    };

    await this.redis.setex(key, FEED_TTL_SEC, JSON.stringify(detail)).catch(() => undefined);
    return detail;
  }

  /** Predictive top-5 cards for the storefront search entry (delegates to FTS-lite). */
  async getPredictiveSearch(query: string, tenantId?: string): Promise<ProductCard[]> {
    const q = query?.trim().slice(0, 100);
    if (!q) throw new BadRequestException('Missing search query');
    const rows = await this.prisma.product
      .findMany({
        where: {
          isPublished: true,
          deletedAt: null,
          ...(tenantId ? { tenantId } : {}),
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        } as never,
        select: CARD_SELECT,
        orderBy: [{ soldCount: 'desc' }] as never,
        take: 5,
      })
      .catch(() => []);
    const cardRows = rows as unknown as CardRow[];
    const sellers = await this.loadSellerMap(cardRows);
    return this.withSellers(cardRows, sellers).map(toProductCard);
  }

  /** Invalidate tenant feed + PDP caches (called on publish/unpublish). */
  async invalidate(tenantId: string | null, slug?: string): Promise<void> {
    if (tenantId) await this.redis.del(this.feedKey(tenantId)).catch(() => undefined);
    if (slug) {
      await this.redis.del(this.pdpKey(slug, tenantId ?? undefined)).catch(() => undefined);
      await this.redis.del(this.pdpKey(slug, undefined)).catch(() => undefined);
    }
  }
}
