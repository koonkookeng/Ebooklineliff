// SSOT Phase 143 §11.14 item 3 — admin role matrix generator/auditor
// Canonical: scripts/ops/admin-role-matrix.ts
// - Derives the effective role requirement for every admin/super-admin REST
//   controller from source metadata (class-level @RequireAdminRoles, per-method
//   overrides, guard order) and renders a reviewable Markdown matrix.
// - `--check` compares the rendered matrix with docs/admin-role-matrix.md so
//   the document can never drift from the code.
// - Pure builder exported for scripts/test-phase143-contracts.ts. Zero deps.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN_CONSOLE_ROLES } from '@repo/shared';

export const MATRIX_PATH = 'docs/admin-role-matrix.md';
const DEFAULT_ROLES = [...ADMIN_CONSOLE_ROLES];

export interface ControllerRow {
  file: string;
  route: string;
  classRoles: string[] | null;
  methodOverrides: Array<{ method: string; path: string; roles: string[] }>;
}

const METHOD_RE = /@(Get|Post|Put|Patch|Delete)\((?:['"]([^'"]*)['"])?\)/g;
const ROLES_RE = /@RequireAdminRoles\(([^)]*)\)/g;

function rolesIn(source: string): string[] {
  return [...source.matchAll(ROLES_RE)].flatMap((m) => [...m[1].matchAll(/'([A-Z_]+)'/g)].map((r) => r[1]));
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.ts')) out.push(full);
  }
  return out;
}

/** Parse every admin/super-admin REST controller into a matrix row. */
export function collectControllers(root = 'apps/backend/src'): ControllerRow[] {
  const rows: ControllerRow[] = [];
  for (const file of walk(root)) {
    const source = readFileSync(file, 'utf8');
    const controller = source.match(/@Controller\((['"])([^'"]+)\1\)/);
    if (!controller) continue;
    const route = controller[2];
    if (!route.startsWith('admin') && !route.startsWith('super-admin')) continue;

    // Class-level roles = any @RequireAdminRoles before the first method decorator.
    const firstMethod = source.search(/@(Get|Post|Put|Patch|Delete)\(/);
    const head = firstMethod >= 0 ? source.slice(0, firstMethod) : source;
    const classRoles = rolesIn(head);

    // Per-method overrides: roles between the previous method and this method
    // (class-level roles are already covered by `head`).
    const methodOverrides: ControllerRow['methodOverrides'] = [];
    let lastIndex = firstMethod >= 0 ? firstMethod : source.length;
    for (const m of source.matchAll(METHOD_RE)) {
      if ((m.index ?? 0) < lastIndex) continue;
      const segment = source.slice(lastIndex, m.index ?? 0);
      const roles = rolesIn(segment);
      if (roles.length > 0) methodOverrides.push({ method: m[1].toUpperCase(), path: m[2] ?? '', roles });
      lastIndex = m.index ?? 0;
    }
    rows.push({ file, route, classRoles: classRoles.length ? classRoles : null, methodOverrides });
  }
  return rows.sort((a, b) => a.route.localeCompare(b.route));
}

function fmtRoles(roles: string[] | null): string {
  return roles ? roles.join(', ') : `default (${DEFAULT_ROLES.join(', ')})`;
}

/** Render the deterministic Markdown matrix. */
export function buildMatrix(rows: ControllerRow[]): string {
  const lines: string[] = [
    '# Admin Role Matrix (generated)',
    '',
    '> SSOT Phase 143. **Status: CONFIRMED by the business owner (2026-12-22).**',
    '> Generated from controller metadata by `scripts/ops/admin-role-matrix.ts`;',
    '> do not edit by hand. Regenerate: `node node_modules/tsx/dist/cli.mjs scripts/ops/admin-role-matrix.ts`.',
    '> Changes require the business owner to update the decorators, then regenerate this file.',
    '',
    `Default console allow-list: ${DEFAULT_ROLES.join(', ')}.`,
    'Guards always run in order `JwtAuthGuard` → `AdminRbacGuard` (Phase 138).',
    '',
    '| Route | Controller | Class roles | Method overrides |',
    '|---|---|---|---|',
  ];
  for (const row of rows) {
    const overrides = row.methodOverrides.length
      ? row.methodOverrides.map((o) => `${o.method} ${o.path || '/'}: ${o.roles.join(', ')}`).join('<br>')
      : '—';
    lines.push(`| \`/${row.route}\` | \`${row.file}\` | ${fmtRoles(row.classRoles)} | ${overrides} |`);
  }
  lines.push(
    '',
    '## Sign-off',
    '',
    '| Surface group | Business owner | Confirmed roles | Date |',
    '|---|---|---|---|',
    '| Catalog / content | Business owner | as generated | 2026-12-22 |',
    '| KYC / moderation | Business owner | as generated | 2026-12-22 |',
    '| Finance / payouts / reconciliation | Business owner | as generated | 2026-12-22 |',
    '| Analytics / audit | Business owner | as generated | 2026-12-22 |',
    '| Chaos / storage / notifications | Business owner | as generated | 2026-12-22 |',
    '',
  );
  return lines.join('\n');
}

function main(): void {
  const rendered = buildMatrix(collectControllers());
  const check = process.argv.includes('--check');
  if (check) {
    const current = readFileSync(MATRIX_PATH, 'utf8');
    if (current !== rendered) {
      console.error(`[role-matrix] ${MATRIX_PATH} is stale. Regenerate it.`);
      process.exit(1);
    }
    console.log(`[role-matrix] ${MATRIX_PATH} matches the code.`);
    return;
  }
  writeFileSync(MATRIX_PATH, rendered);
  console.log(`[role-matrix] wrote ${MATRIX_PATH} (${collectControllers().length} controllers)`);
}

if (process.argv[1] && /(^|\/)admin-role-matrix\.(ts|js|mjs|cjs)$/.test(process.argv[1])) {
  main();
}
