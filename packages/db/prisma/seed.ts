/**
 * SSOT Phase 134 §7.3 — idempotent database seed engine
 * Canonical: packages/db/prisma/seed.ts
 * (legacy src/database/prisma/seed.ts)
 *
 * - Reference data (default tenant, taxonomy, achievement badges) is upserted
 *   by natural key (slug/code) so every run converges to the same rows.
 * - Demo/business rows (reward catalog) use fixed UUIDs + upsert-by-id and are
 *   only written with --demo / SEED_DEMO_DATA=true.
 * - Production is fail-closed: NODE_ENV=production requires
 *   --allow-production / SEED_ALLOW_PRODUCTION=true (matches the review-phase
 *   safety rule: never mutate production implicitly).
 * - Pure helpers (parseSeedArgs / assertSeedAllowed / plan) are exported for
 *   scripts/test-phase134-contracts.ts and run without a database.
 * - Zero new deps (@prisma/client only).
 */
import { PrismaClient } from '@prisma/client';

// ---------------------------------------------------------------------------
// Seed plan (deterministic, reviewable constants)
// ---------------------------------------------------------------------------

export const SEED_TENANT = {
  slug: 'default',
  name: 'Ebookline Default Tenant',
  status: 'ACTIVE',
  primaryColor: '#00C300',
  isActive: true,
} as const;

export const SEED_CATEGORIES = [
  { slug: 'books', name: 'หนังสือ', description: 'หนังสือเล่มจริงและสิ่งพิมพ์' },
  { slug: 'ebooks', name: 'อีบุ๊ก', description: 'หนังสืออิเล็กทรอนิกส์ (E-Book)' },
  { slug: 'courses', name: 'คอร์สเรียน', description: 'คอร์สเรียนออนไลน์และวิดีโอบทเรียน' },
  { slug: 'live-classes', name: 'ไลฟ์คลาส', description: 'คลาสเรียนสดแบบอินเทอร์แอกทีฟ' },
] as const;

export const SEED_BADGES = [
  {
    code: 'FIRST_READ',
    name: 'นักอ่านหน้าแรก',
    description: 'เปิดอ่านหนังสือเล่มแรกสำเร็จ',
    iconUrl: '/badges/first-read.svg',
    category: 'READING_MILESTONE',
    criteriaType: 'PAGES_READ',
    criteriaThreshold: 1,
    pointsReward: 50,
  },
  {
    code: 'STREAK_7',
    name: 'อ่านต่อเนื่อง 7 วัน',
    description: 'เช็กอินต่อเนื่อง 7 วัน',
    iconUrl: '/badges/streak-7.svg',
    category: 'LEARNING_STREAK',
    criteriaType: 'STREAK_DAYS',
    criteriaThreshold: 7,
    pointsReward: 100,
  },
  {
    code: 'STREAK_30',
    name: 'อ่านต่อเนื่อง 30 วัน',
    description: 'เช็กอินต่อเนื่อง 30 วัน',
    iconUrl: '/badges/streak-30.svg',
    category: 'LEARNING_STREAK',
    criteriaType: 'STREAK_DAYS',
    criteriaThreshold: 30,
    pointsReward: 300,
  },
  {
    code: 'COURSE_COMPLETE',
    name: 'เรียนจบคอร์สแรก',
    description: 'เรียนจบคอร์สเรียนครบหลักสูตร',
    iconUrl: '/badges/course-complete.svg',
    category: 'READING_MILESTONE',
    criteriaType: 'COURSES_COMPLETED',
    criteriaThreshold: 1,
    pointsReward: 200,
  },
] as const;

/** Demo catalog (business data): fixed UUIDs keep reruns idempotent. */
export const SEED_REWARD_ITEMS = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    title: 'ส่วนลด 50 บาท',
    description: 'คูปองส่วนลด 50 บาทสำหรับคำสั่งซื้อครั้งถัดไป',
    imageUrl: '/rewards/discount-50.svg',
    rewardType: 'DISCOUNT_COUPON',
    pointsRequired: 500,
    stockQty: 100,
    discountAmount: '50.00',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    title: 'ปลดล็อกอีบุ๊ก 1 เล่ม',
    description: 'แลกสิทธิ์อ่านอีบุ๊กที่ร่วมรายการ 1 เล่ม',
    imageUrl: '/rewards/ebook-unlock.svg',
    rewardType: 'EBOOK_UNLOCK',
    pointsRequired: 1500,
    stockQty: 20,
    discountAmount: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    title: 'Streak Freeze 1 ครั้ง',
    description: 'ปกป้องสตรีคการอ่าน 1 วันเมื่อพลาดเช็กอิน',
    imageUrl: '/rewards/streak-freeze.svg',
    rewardType: 'STREAK_FREEZE_ITEM',
    pointsRequired: 300,
    stockQty: 50,
    discountAmount: null,
  },
] as const;

// ---------------------------------------------------------------------------
// Options + guards
// ---------------------------------------------------------------------------

export interface SeedOptions {
  environment: string;
  allowProduction: boolean;
  withDemoData: boolean;
}

export interface SeedResult {
  tenant: number;
  categories: number;
  badges: number;
  rewardItems: number;
}

const TRUE_FLAGS = new Set(['true', '1', 'yes']);

/** CLI flags win, then env vars, then safe defaults. */
export function parseSeedArgs(
  argv: readonly string[],
  env: Record<string, string | undefined>,
): SeedOptions {
  return {
    environment: env.NODE_ENV ?? 'development',
    allowProduction: argv.includes('--allow-production') || TRUE_FLAGS.has((env.SEED_ALLOW_PRODUCTION ?? '').toLowerCase()),
    withDemoData: argv.includes('--demo') || TRUE_FLAGS.has((env.SEED_DEMO_DATA ?? '').toLowerCase()),
  };
}

/** Fail-closed in production unless explicitly allowed. */
export function assertSeedAllowed(options: SeedOptions): void {
  if (options.environment === 'production' && !options.allowProduction) {
    throw new Error('Refusing to seed production without --allow-production (or SEED_ALLOW_PRODUCTION=true)');
  }
}

/** Human-readable plan (no I/O) for logs and --dry-run style checks. */
export function seedPlan(options: SeedOptions): string[] {
  const lines = [
    `environment=${options.environment}`,
    `tenant=${SEED_TENANT.slug}`,
    `categories=${SEED_CATEGORIES.length}`,
    `badges=${SEED_BADGES.length}`,
    `rewardItems=${options.withDemoData ? SEED_REWARD_ITEMS.length : 0}`,
  ];
  return lines;
}

// ---------------------------------------------------------------------------
// Minimal client surface so the engine is testable without a database
// ---------------------------------------------------------------------------

export interface SeedUpsertArgs {
  where: Record<string, string>;
  update: Record<string, unknown>;
  create: Record<string, unknown>;
}

export interface SeedUpsertDelegate {
  upsert(args: SeedUpsertArgs): Promise<unknown>;
}

export interface SeedClient {
  tenant: SeedUpsertDelegate;
  category: SeedUpsertDelegate;
  badge: SeedUpsertDelegate;
  rewardItem: SeedUpsertDelegate;
}

/** Idempotent upserts; safe to rerun any number of times. */
export async function seed(client: SeedClient, options: SeedOptions): Promise<SeedResult> {
  assertSeedAllowed(options);

  await client.tenant.upsert({
    where: { slug: SEED_TENANT.slug },
    update: { name: SEED_TENANT.name, status: SEED_TENANT.status, primaryColor: SEED_TENANT.primaryColor, isActive: SEED_TENANT.isActive },
    create: { ...SEED_TENANT },
  });

  for (const category of SEED_CATEGORIES) {
    await client.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: { ...category },
    });
  }

  for (const badge of SEED_BADGES) {
    await client.badge.upsert({
      where: { code: badge.code },
      update: {
        name: badge.name,
        description: badge.description,
        iconUrl: badge.iconUrl,
        category: badge.category,
        criteriaType: badge.criteriaType,
        criteriaThreshold: badge.criteriaThreshold,
        pointsReward: badge.pointsReward,
      },
      create: { ...badge },
    });
  }

  let rewardItems = 0;
  if (options.withDemoData) {
    for (const item of SEED_REWARD_ITEMS) {
      await client.rewardItem.upsert({
        where: { id: item.id },
        update: { title: item.title, description: item.description, pointsRequired: item.pointsRequired, stockQty: item.stockQty },
        create: { ...item },
      });
      rewardItems++;
    }
  }

  return { tenant: 1, categories: SEED_CATEGORIES.length, badges: SEED_BADGES.length, rewardItems };
}

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const options = parseSeedArgs(process.argv.slice(2), process.env);
  assertSeedAllowed(options);
  console.log(`[seed] ${seedPlan(options).join(' | ')}`);
  const prisma = new PrismaClient();
  try {
    const result = await seed(prisma as unknown as SeedClient, options);
    console.log(`[seed] done: ${JSON.stringify(result)}`);
  } finally {
    await prisma.$disconnect();
  }
}

// Run only when executed directly (`tsx packages/db/prisma/seed.ts`), never on import.
if (process.argv[1] && /(^|\/)seed\.(ts|js|mjs|cjs)$/.test(process.argv[1])) {
  void main().catch((err: unknown) => {
    console.error('[seed] failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
