// SSOT Phase 150 §10-11 — legacy verifier archival contracts (location,
// rewritten paths, resolvable references, real run, docs/memory).
// Run: npx tsx scripts/test-phase150-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const LEGACY = 'scripts/legacy';
const legacyFiles = readdirSync(LEGACY).filter((f) => /^verify-phase.*\.ts$/.test(f)).sort();

// ---------- 1. Location ----------
function sectionLocation(): void {
  assert.equal(legacyFiles.length, 11, `expected 11 archived verifiers, got ${legacyFiles.length}`);
  const atRoot = readdirSync('scripts').filter((f) => /^verify-phase.*\.ts$/.test(f));
  assert.deepEqual(atRoot, [], 'no verify-phase script may remain at the scripts root');
  assert.ok(existsSync(join(LEGACY, 'verify-phase000.ts')));
  assert.ok(existsSync(join(LEGACY, 'verify-phase011.ts')));
  ok('Location: 11 verifiers under scripts/legacy, none at the root');
}

// ---------- 2. Relative depth rewritten ----------
function sectionDepth(): void {
  for (const file of legacyFiles) {
    const src = read(join(LEGACY, file));
    assert.ok(!/from '\.\.\/(apps|packages)/.test(src), `${file}: one-level import would escape scripts/legacy`);
    for (const m of src.matchAll(/from '(\.[^']+)'/g)) {
      const target = m[1].replace(/\/[^/]+$/, '');
      assert.ok(target.startsWith('../../'), `${file}: relative import ${m[1]} must climb two levels`);
    }
  }
  ok('Depth: every relative import climbs two levels (scripts/legacy -> root)');
}

// ---------- 3. Referenced scripts still exist ----------
function sectionReferences(): void {
  for (const file of legacyFiles) {
    const src = read(join(LEGACY, file));
    for (const m of src.matchAll(/scripts\/[A-Za-z0-9._/-]+\.ts/g)) {
      assert.ok(existsSync(m[0]), `${file}: references missing ${m[0]}`);
    }
  }
  const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.equal(pkg.scripts['verify:phase000'], 'tsx scripts/legacy/verify-phase000.ts');
  ok('References: every scripts/*.ts path inside the archive resolves; package script updated');
}

// ---------- 4. Real run of the archived entry ----------
function sectionRun(): void {
  const out = execFileSync(
    process.execPath,
    ['node_modules/tsx/dist/cli.mjs', 'scripts/legacy/verify-phase000.ts'],
    { encoding: 'utf8', env: { ...process.env, DATABASE_URL: 'postgresql://u:p@localhost:5432/db' } },
  );
  assert.ok(out.includes('Phase000 SSOT Gate 1 PASS'), `unexpected output: ${out}`);
  ok('Real run: pnpm verify:phase000 executes from the archive and passes');
}

// ---------- 5. Archive documentation ----------
function sectionDocs(): void {
  const archive = read(join(LEGACY, 'README.md'));
  for (const marker of ['archived', 'part of CI', 'pnpm verify:all', 'scripts/test-phaseNNN-contracts.ts']) {
    assert.ok(archive.includes(marker), `archive README missing: ${marker}`);
  }
  assert.ok(read('README.md').includes('scripts/legacy/'));
  assert.ok(read('memory.md').includes('Phase 150'));
  ok('Docs: archive README explains status, main README points to it, memory records Phase 150');
}

function main(): void {
  sectionLocation();
  sectionDepth();
  sectionReferences();
  sectionRun();
  sectionDocs();
}

try {
  main();
  console.log(`\nPhase150 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
