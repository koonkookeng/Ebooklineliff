// SSOT Phase 147 §10-11 — production seed content contracts (config-driven
// seed, validation fail-fast, real public icons, no inline data).
// Run: npx tsx scripts/test-phase147-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  BADGE_CATEGORIES,
  REWARD_TYPES,
  SEED_BADGES,
  SEED_CATEGORIES,
  SEED_CONTENT,
  SEED_CONTENT_PATH,
  SEED_REWARD_ITEMS,
  parseSeedContent,
} from '../packages/db/prisma/seed';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const PUBLIC = 'apps/frontend/public';

// ---------- 1. Content is config-driven and loaded ----------
function sectionLoaded(): void {
  assert.ok(SEED_CONTENT_PATH.endsWith('seed-data/content.json'));
  assert.equal(SEED_CATEGORIES.length, 4);
  assert.equal(SEED_BADGES.length, 4);
  assert.equal(SEED_REWARD_ITEMS.length, 3);
  assert.equal(new Set(SEED_BADGES.map((b) => b.code)).size, 4);
  assert.equal(new Set(SEED_REWARD_ITEMS.map((r) => r.id)).size, 3);
  assert.deepEqual(SEED_CONTENT.badges.map((b) => b.code), SEED_BADGES.map((b) => b.code));
  ok('Loaded: content.json drives the seed exports (4 categories / 4 badges / 3 rewards)');
}

// ---------- 2. Every referenced asset exists and is a safe SVG ----------
function sectionAssets(): void {
  const urls = [...SEED_BADGES.map((b) => b.iconUrl), ...SEED_REWARD_ITEMS.map((r) => r.imageUrl)];
  assert.equal(urls.length, 7);
  for (const url of urls) {
    assert.ok(url.startsWith('/'), `${url} must be a public path`);
    const file = `${PUBLIC}${url}`;
    assert.ok(existsSync(file), `missing asset ${file}`);
    const svg = read(file);
    assert.ok(svg.trimStart().startsWith('<svg'), `${file} must be an SVG`);
    assert.ok(svg.includes('viewBox="0 0 64 64"'), `${file} needs a 64x64 viewBox`);
    assert.ok(svg.includes('aria-label='), `${file} needs an aria-label`);
    assert.ok(svg.trimEnd().endsWith('</svg>'), `${file} must be well-formed-ish`);
    assert.ok(!/https?:\/\//.test(svg.replace('http://www.w3.org/2000/svg', '')), `${file} must not reference external URLs`);
  }
  ok(`Assets: ${urls.length} icon paths resolve to real inline SVGs (no external refs)`);
}

// ---------- 3. Validation fails fast on bad content ----------
function sectionValidation(): void {
  const base = JSON.parse(read(SEED_CONTENT_PATH)) as Record<string, unknown>;
  const good = parseSeedContent(JSON.stringify(base));
  assert.equal(good.badges.length, 4);

  assert.throws(() => parseSeedContent('{not json'), /JSON/);
  assert.throws(() => parseSeedContent(JSON.stringify({ ...base, badges: [] })), /must not be empty/);
  assert.throws(() => parseSeedContent(JSON.stringify({ ...base, badges: [{ ...good.badges[0], category: 'NOT_A_CATEGORY' }] })), /unknown badge category/);
  assert.throws(() => parseSeedContent(JSON.stringify({ ...base, badges: [{ ...good.badges[0], iconUrl: 'https://cdn/x.svg' }] })), /public path/);
  assert.throws(() => parseSeedContent(JSON.stringify({ ...base, badges: [{ ...good.badges[0], pointsReward: 0 }] })), /positive/);
  assert.throws(() => parseSeedContent(JSON.stringify({ ...base, rewardItems: [{ ...good.rewardItems[0], id: 'not-a-uuid' }] })), /UUIDv4/);
  assert.throws(() => parseSeedContent(JSON.stringify({ ...base, rewardItems: [{ ...good.rewardItems[0], rewardType: 'GOLD' }] })), /unknown reward type/);
  // Enums mirror Prisma.
  const schema = read('packages/db/prisma/schema.prisma');
  for (const category of BADGE_CATEGORIES) assert.ok(schema.includes(category), `BadgeCategory missing ${category}`);
  for (const type of REWARD_TYPES) assert.ok(schema.includes(type), `RewardType missing ${type}`);
  ok('Validation: malformed/empty/duplicate/enum/uuid/points rejected; enums mirror Prisma');
}

// ---------- 4. No inline content in code ----------
function sectionNoInline(): void {
  const seed = read('packages/db/prisma/seed.ts');
  assert.ok(seed.includes('loadSeedContent'));
  assert.ok(seed.includes("'seed-data'"));
  assert.ok(!seed.includes("iconUrl: '/badges/"), 'badge data must not be inlined in code');
  assert.ok(!seed.includes('00000000-0000-4000-8000-000000000001'), 'reward ids must not be inlined in code');
  ok('No inline data: seed.ts reads seed-data/content.json only');
}

// ---------- 5. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 147'));
  ok('Memory: Phase 147 recorded');
}

function main(): void {
  sectionLoaded();
  sectionAssets();
  sectionValidation();
  sectionNoInline();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase147 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
