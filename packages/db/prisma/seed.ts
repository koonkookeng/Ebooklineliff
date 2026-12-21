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
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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

export interface SeedCategory {
  slug: string;
  name: string;
  description: string;
}
export interface SeedBadge {
  code: string;
  name: string;
  description: string;
  iconUrl: string;
  category: string;
  criteriaType: string;
  criteriaThreshold: number;
  pointsReward: number;
}
export interface SeedRewardItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  rewardType: string;
  pointsRequired: number;
  stockQty: number;
  discountAmount: string | null;
}
export interface SeedContent {
  categories: SeedCategory[];
  badges: SeedBadge[];
  rewardItems: SeedRewardItem[];
}

/** Mirrors the Prisma enums; the loader rejects anything else. */
export const BADGE_CATEGORIES = [
  'READING_MILESTONE',
  'LEARNING_STREAK',
  'PURCHASE_COMMUNITY',
  'SOCIAL_AFFILIATE',
  'SPECIAL_EVENT',
] as const;
export const REWARD_TYPES = [
  'EBOOK_UNLOCK',
  'COURSE_UNLOCK',
  'DISCOUNT_COUPON',
  'PHYSICAL_ITEM',
  'STREAK_FREEZE_ITEM',
] as const;

const SEED_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * Parse + validate the production content file. Fail-fast: a malformed file
 * must never seed half-valid reference data.
 */
export function parseSeedContent(raw: string): SeedContent {
  const parsed = JSON.parse(raw) as Partial<SeedContent>;
  const categories = parsed.categories ?? [];
  const badges = parsed.badges ?? [];
  const rewardItems = parsed.rewardItems ?? [];
  if (!Array.isArray(categories) || !Array.isArray(badges) || !Array.isArray(rewardItems)) {
    throw new Error('seed content: categories/badges/rewardItems must be arrays');
  }
  if (categories.length === 0 || badges.length === 0 || rewardItems.length === 0) {
    throw new Error('seed content: categories/badges/rewardItems must not be empty');
  }
  const unique = (values: string[], label: string): void => {
    if (new Set(values).size !== values.length) throw new Error(`seed content: duplicate ${label}`);
  };
  unique(categories.map((c) => c.slug), 'category slug');
  unique(badges.map((b) => b.code), 'badge code');
  unique(rewardItems.map((r) => r.id), 'reward id');
  for (const badge of badges) {
    if (!(BADGE_CATEGORIES as readonly string[]).includes(badge.category)) {
      throw new Error(`seed content: unknown badge category ${badge.category}`);
    }
    if (!badge.iconUrl.startsWith('/')) throw new Error(`seed content: badge icon must be a public path (${badge.iconUrl})`);
    if (!(badge.criteriaThreshold > 0) || !(badge.pointsReward > 0)) {
      throw new Error(`seed content: badge ${badge.code} needs positive threshold/points`);
    }
  }
  for (const item of rewardItems) {
    if (!SEED_UUID_RE.test(item.id)) throw new Error(`seed content: reward id must be a UUIDv4 (${item.id})`);
    if (!(REWARD_TYPES as readonly string[]).includes(item.rewardType)) {
      throw new Error(`seed content: unknown reward type ${item.rewardType}`);
    }
    if (!(item.pointsRequired > 0)) throw new Error(`seed content: reward ${item.id} needs positive points`);
    if (!item.imageUrl.startsWith('/')) throw new Error('seed content: reward image must be a public path');
  }
  return { categories, badges, rewardItems };
}

/** Production content lives in seed-data/content.json (reviewable, no code). */
export const SEED_CONTENT_PATH = join(__dirname, 'seed-data', 'content.json');
export function loadSeedContent(path = SEED_CONTENT_PATH): SeedContent {
  return parseSeedContent(readFileSync(path, 'utf8'));
}

export const SEED_CONTENT = loadSeedContent();
export const SEED_CATEGORIES = SEED_CONTENT.categories;
export const SEED_BADGES = SEED_CONTENT.badges;
export const SEED_REWARD_ITEMS = SEED_CONTENT.rewardItems;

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
