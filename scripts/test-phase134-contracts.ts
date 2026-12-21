// SSOT Phase 134 §10-11 — contract tests (seed plan invariants, option
// parsing, production guard, idempotent upserts, enum SSOT parity, wiring).
// Run: npx tsx scripts/test-phase134-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SEED_BADGES,
  SEED_CATEGORIES,
  SEED_REWARD_ITEMS,
  SEED_TENANT,
  assertSeedAllowed,
  parseSeedArgs,
  seed,
  seedPlan,
  type SeedClient,
  type SeedOptions,
  type SeedUpsertArgs,
} from '../packages/db/prisma/seed';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

function enumValues(schema: string, name: string): Set<string> {
  const match = schema.match(new RegExp(`enum ${name} \\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `enum ${name} missing from schema`);
  return new Set(
    match[1]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('//')),
  );
}

type DelegateKey = 'tenant' | 'category' | 'badge' | 'rewardItem';

function fakeClient(): { client: SeedClient; calls: Record<DelegateKey, SeedUpsertArgs[]> } {
  const calls: Record<DelegateKey, SeedUpsertArgs[]> = { tenant: [], category: [], badge: [], rewardItem: [] };
  const delegate = (key: DelegateKey) => ({
    upsert: async (args: SeedUpsertArgs) => {
      calls[key].push(args);
      return {};
    },
  });
  return {
    calls,
    client: {
      tenant: delegate('tenant'),
      category: delegate('category'),
      badge: delegate('badge'),
      rewardItem: delegate('rewardItem'),
    },
  };
}

const DEV: SeedOptions = { environment: 'development', allowProduction: false, withDemoData: false };

// ---------- 1. Seed is a real implementation, not a scaffold ----------
function sectionImplemented(): void {
  const src = read('packages/db/prisma/seed.ts');
  assert.ok(!src.includes('export const placeholder = true'));
  assert.ok(!src.includes('AUTO-SCAFFOLD'));
  assert.ok(src.includes('Phase 134'));
  assert.ok(src.includes('upsert'));
  assert.ok(src.includes('Refusing to seed production'));
  const rootPkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.equal(rootPkg.scripts['db:seed'], 'tsx packages/db/prisma/seed.ts');
  ok('Implemented: no placeholder markers, upsert-based, db:seed script wired');
}

// ---------- 2. Plan invariants + Prisma enum parity ----------
function sectionPlanData(): void {
  const schema = read('packages/db/prisma/schema.prisma');
  const badgeCategories = enumValues(schema, 'BadgeCategory');
  const rewardTypes = enumValues(schema, 'RewardType');
  const tenantStatuses = enumValues(schema, 'TenantStatus');

  assert.equal(SEED_TENANT.slug, 'default');
  assert.ok(tenantStatuses.has(SEED_TENANT.status), `tenant status ${SEED_TENANT.status} not in TenantStatus`);

  const categorySlugs = SEED_CATEGORIES.map((c) => c.slug);
  assert.equal(new Set(categorySlugs).size, categorySlugs.length, 'category slugs must be unique');

  const badgeCodes = SEED_BADGES.map((b) => b.code);
  assert.equal(new Set(badgeCodes).size, badgeCodes.length, 'badge codes must be unique');
  for (const badge of SEED_BADGES) {
    assert.ok(badgeCategories.has(badge.category), `badge category ${badge.category} not in BadgeCategory`);
    assert.ok(badge.criteriaThreshold > 0);
    assert.ok(badge.pointsReward > 0);
    assert.ok(badge.iconUrl.startsWith('/'));
  }

  const rewardIds = SEED_REWARD_ITEMS.map((r) => r.id);
  assert.equal(new Set(rewardIds).size, rewardIds.length, 'reward ids must be unique');
  for (const id of rewardIds) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  for (const item of SEED_REWARD_ITEMS) {
    assert.ok(rewardTypes.has(item.rewardType), `reward type ${item.rewardType} not in RewardType`);
    assert.ok(item.pointsRequired > 0);
  }
  ok('Plan: unique natural keys + deterministic UUIDv4 ids + Prisma enum parity');
}

// ---------- 3. Option parsing ----------
function sectionOptions(): void {
  assert.deepEqual(parseSeedArgs([], {}), DEV);
  assert.deepEqual(parseSeedArgs([], { NODE_ENV: 'staging' }), { ...DEV, environment: 'staging' });
  assert.equal(parseSeedArgs(['--allow-production', '--demo'], {}).allowProduction, true);
  assert.equal(parseSeedArgs(['--allow-production', '--demo'], {}).withDemoData, true);
  assert.equal(parseSeedArgs([], { SEED_ALLOW_PRODUCTION: 'TRUE', SEED_DEMO_DATA: '1' }).allowProduction, true);
  assert.equal(parseSeedArgs([], { SEED_ALLOW_PRODUCTION: 'TRUE', SEED_DEMO_DATA: '1' }).withDemoData, true);
  assert.equal(parseSeedArgs([], { SEED_ALLOW_PRODUCTION: 'no' }).allowProduction, false);
  ok('Options: flags > env > defaults, case-insensitive true parsing');
}

// ---------- 4. Production guard ----------
function sectionGuard(): void {
  assert.doesNotThrow(() => assertSeedAllowed(DEV));
  assert.doesNotThrow(() => assertSeedAllowed({ ...DEV, environment: 'staging' }));
  assert.throws(() => assertSeedAllowed({ ...DEV, environment: 'production' }), /--allow-production/);
  assert.doesNotThrow(() => assertSeedAllowed({ ...DEV, environment: 'production', allowProduction: true }));
  ok('Guard: production fail-closed unless explicitly allowed');
}

// ---------- 5. Seed plan (demo gating) ----------
function sectionPlan(): void {
  const base = seedPlan(DEV);
  assert.ok(base.includes('environment=development'));
  assert.ok(base.includes(`categories=${SEED_CATEGORIES.length}`));
  assert.ok(base.includes(`badges=${SEED_BADGES.length}`));
  assert.ok(base.includes('rewardItems=0'));
  assert.ok(seedPlan({ ...DEV, withDemoData: true }).includes(`rewardItems=${SEED_REWARD_ITEMS.length}`));
  ok('Plan: counts mirror constants, demo rows gated');
}

// ---------- 6. Idempotent upserts (no DB) ----------
async function sectionUpsert(): Promise<void> {
  const { client, calls } = fakeClient();
  const first = await seed(client, DEV);
  assert.deepEqual(first, { tenant: 1, categories: SEED_CATEGORIES.length, badges: SEED_BADGES.length, rewardItems: 0 });
  assert.equal(calls.tenant.length, 1);
  assert.equal(calls.tenant[0].where.slug, 'default');
  assert.deepEqual(calls.category.map((c) => c.where.slug), SEED_CATEGORIES.map((c) => c.slug));
  assert.deepEqual(calls.badge.map((b) => b.where.code), SEED_BADGES.map((b) => b.code));
  assert.equal(calls.rewardItem.length, 0);
  for (const call of [...calls.tenant, ...calls.category, ...calls.badge]) {
    assert.ok(call.update && call.create, 'upsert must carry update + create');
  }

  // Rerun: same keys, still upsert (never duplicate inserts).
  const second = await seed(client, { ...DEV, withDemoData: true });
  assert.equal(second.rewardItems, SEED_REWARD_ITEMS.length);
  assert.equal(calls.tenant.length, 2);
  assert.equal(calls.category.length, SEED_CATEGORIES.length * 2);
  assert.equal(calls.badge.length, SEED_BADGES.length * 2);
  assert.deepEqual(calls.rewardItem.map((r) => r.where.id), SEED_REWARD_ITEMS.map((r) => r.id));
  ok('Seed: reruns upsert the same keys (idempotent), demo catalog fixed-id');
}

// ---------- 7. Guard runs before any write ----------
async function sectionGuardBeforeWrite(): Promise<void> {
  const { client, calls } = fakeClient();
  await assert.rejects(() => seed(client, { ...DEV, environment: 'production' }), /--allow-production/);
  assert.deepEqual(
    { tenant: calls.tenant.length, category: calls.category.length, badge: calls.badge.length, rewardItem: calls.rewardItem.length },
    { tenant: 0, category: 0, badge: 0, rewardItem: 0 },
  );
  const allowed = fakeClient();
  await seed(allowed.client, { ...DEV, environment: 'production', allowProduction: true });
  assert.equal(allowed.calls.tenant.length, 1);
  ok('Guard: production abort happens before any write; allowed run proceeds');
}

// ---------- 8. Docs + memory record ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(!readme.includes('`packages/db/prisma/seed.ts` ยังเป็น placeholder'));
  assert.ok(readme.includes('pnpm db:seed'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 134'));
  ok('Docs: README §11.8 updated + memory.md records Phase 134');
}

async function main(): Promise<void> {
  sectionImplemented();
  sectionPlanData();
  sectionOptions();
  sectionGuard();
  sectionPlan();
  await sectionUpsert();
  await sectionGuardBeforeWrite();
  sectionDocs();
}

void main().then(
  () => console.log(`\nPhase134 contracts: ${passed} checks passed`),
  (e: unknown) => {
    console.error(e);
    process.exit(1);
  },
);
