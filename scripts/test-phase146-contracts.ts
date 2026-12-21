// SSOT Phase 146 §10-11 — container-native secrets (*_FILE) contracts
// (key mapping, hydrate/trim/no-override, fail-closed missing/empty/oversize,
// real temp files, main.ts wiring, existing secretRef mechanism, docs/memory).
// Run: npx tsx scripts/test-phase146-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SECRET_FILE_MAX_BYTES,
  loadFileSecrets,
  secretBaseKey,
} from '../apps/backend/src/infra/config/env-loader';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const TMP_BASE = '/tmp/opencode';

// ---------- 1. Key mapping ----------
function sectionKeys(): void {
  assert.equal(secretBaseKey('JWT_SECRET_FILE'), 'JWT_SECRET');
  assert.equal(secretBaseKey('R2_SECRET_ACCESS_KEY_FILE'), 'R2_SECRET_ACCESS_KEY');
  assert.equal(secretBaseKey('JWT_FILE'), 'JWT');
  assert.equal(secretBaseKey('JWT_SECRET'), null);
  assert.equal(secretBaseKey('_FILE'), null);
  assert.equal(secretBaseKey('FILE'), null);
  ok('Keys: <NAME>_FILE -> <NAME>, plain keys and bare _FILE ignored');
}

// ---------- 2. Hydration semantics ----------
function sectionHydrate(): void {
  const target: Record<string, string | undefined> = {
    JWT_SECRET_FILE: '/run/secrets/jwt',
    EXPLICIT_FILE: '/run/secrets/explicit',
    EXPLICIT: 'from-env',
    EMPTY_POINTER_FILE: '',
    NOT_A_SECRET: 'x',
  };
  const files: Record<string, string> = {
    '/run/secrets/jwt': 'file-secret-32-characters-minimum\n',
    '/run/secrets/explicit': 'ignored',
  };
  const result = loadFileSecrets(target, (path) => {
    if (!(path in files)) throw new Error(`ENOENT ${path}`);
    return files[path];
  });
  assert.equal(target.JWT_SECRET, 'file-secret-32-characters-minimum');
  assert.equal(target.EXPLICIT, 'from-env', 'explicit env wins over the file');
  assert.equal(target.EMPTY_POINTER_FILE, '');
  assert.deepEqual(result, { loaded: ['JWT_SECRET'], skipped: ['EXPLICIT'] });
  ok('Hydrate: trailing newline trimmed, explicit env wins, empty pointer skipped');
}

// ---------- 3. Fail-closed cases ----------
function sectionFailClosed(): void {
  assert.throws(
    () => loadFileSecrets({ JWT_SECRET_FILE: '/missing' }, () => {
      throw new Error('ENOENT');
    }),
    /ENOENT/,
  );
  assert.throws(() => loadFileSecrets({ JWT_SECRET_FILE: '/empty' }, () => ''), /is empty/);
  assert.throws(
    () => loadFileSecrets({ JWT_SECRET_FILE: '/big' }, () => 'x'.repeat(SECRET_FILE_MAX_BYTES + 1)),
    /exceeds/,
  );
  assert.equal(SECRET_FILE_MAX_BYTES, 64 * 1024);
  ok('Fail-closed: unreadable/empty/oversized secret files throw, never silently unset');
}

// ---------- 4. Real files on disk ----------
function sectionRealFiles(): void {
  const dir = mkdtempSync(join(TMP_BASE, 'phase146-'));
  try {
    writeFileSync(join(dir, 'jwt'), 'real-file-secret\n');
    writeFileSync(join(dir, 'multi'), 'line1\nline2\n');
    const target: Record<string, string | undefined> = {
      JWT_SECRET_FILE: join(dir, 'jwt'),
      PEM_FILE: join(dir, 'multi'),
    };
    loadFileSecrets(target);
    assert.equal(target.JWT_SECRET, 'real-file-secret');
    assert.equal(target.PEM, 'line1\nline2', 'only ONE trailing newline is trimmed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  ok('Real files: byte-exact value (single trailing newline removed)');
}

// ---------- 5. main.ts wiring ----------
function sectionWiring(): void {
  const main = read('apps/backend/src/main.ts');
  assert.ok(main.includes('loadFileSecrets'));
  const envAt = main.indexOf('loadEnvFiles()');
  const secretsAt = main.indexOf('loadFileSecrets()');
  const parseAt = main.indexOf('AppConfigSchema.parse(process.env)');
  assert.ok(envAt > 0 && secretsAt > envAt && parseAt > secretsAt, '.env then *_FILE then config parse');
  ok('Wiring: main.ts hydrates secret files after .env and before config parsing');
}

// ---------- 6. Deployment mechanism + docs ----------
function sectionDeploy(): void {
  const k8s = read('apps/backend/src/infra/k8s/backend-deployment.yaml');
  assert.ok(k8s.includes('secretRef'), 'k8s injects secrets via secretRef (no inline values)');
  const readme = read('README.md');
  assert.ok(readme.includes('_FILE'));
  assert.ok(read('memory.md').includes('Phase 146'));
  ok('Deploy: k8s secretRef kept, *_FILE documented, memory records Phase 146');
}

function main(): void {
  sectionKeys();
  sectionHydrate();
  sectionFailClosed();
  sectionRealFiles();
  sectionWiring();
  sectionDeploy();
}

try {
  main();
  console.log(`\nPhase146 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
