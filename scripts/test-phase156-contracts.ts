// SSOT Phase 156 §10.1 — Web workspace contracts.
// Run: npx tsx scripts/test-phase156-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { WorkspacePaneSchema, WorkspaceStateSchema } from '../packages/shared/src/index';
import {
  WORKSPACE_DUAL_MIN_WIDTH,
  WORKSPACE_TRIPLE_MIN_WIDTH,
  maxWorkspacePanes,
  resolveWorkspaceLayout,
} from '../apps/frontend/platform/domain/workspace-layout';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function walkFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(file));
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) out.push(file);
  }
  return out;
}

function duplicatePageUrls(root = 'apps/frontend/app'): Array<{ url: string; files: string[] }> {
  const pages: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'page.tsx') pages.push(file);
    }
  };
  walk(root);
  const byUrl = new Map<string, string[]>();
  for (const file of pages) {
    const segments = relative(root, dirname(file))
      .split(sep)
      .filter((s) => s && !/^\(.*\)$/.test(s))
      .map((s) => (/^\[.*\]$/.test(s) ? '[]' : s));
    const url = `/${segments.join('/')}`.replace(/\/$/, '') || '/';
    byUrl.set(url, [...(byUrl.get(url) ?? []), file]);
  }
  return [...byUrl.entries()]
    .filter(([, files]) => files.length > 1)
    .map(([url, files]) => ({ url, files }));
}

function main(): void {
  // 1. Workspace pane policy (pure, width + capability driven).
  {
    assert.equal(maxWorkspacePanes(375, true), 1);
    assert.equal(maxWorkspacePanes(WORKSPACE_DUAL_MIN_WIDTH - 1, true), 1);
    assert.equal(maxWorkspacePanes(WORKSPACE_DUAL_MIN_WIDTH, true), 2);
    assert.equal(maxWorkspacePanes(1440, true), 2);
    assert.equal(maxWorkspacePanes(WORKSPACE_TRIPLE_MIN_WIDTH, true), 3);
    assert.equal(maxWorkspacePanes(1440, false), 1, 'no multi-pane capability → one pane');
    assert.equal(resolveWorkspaceLayout(1440, true), 'DUAL');
    assert.equal(resolveWorkspaceLayout(1600, true), 'TRIPLE');
    assert.equal(resolveWorkspaceLayout(800, true), 'SINGLE');
    ok('workspace layout: 1/2/3 panes by width + capability');
  }

  // 2. Shared workspace contract.
  {
    const pane = WorkspacePaneSchema.parse({ id: 'p1', route: '/merchant/orders', title: 'Orders' });
    assert.equal(pane.pinned, false, 'pinned defaults');
    assert.equal(WorkspacePaneSchema.safeParse({ id: 'p1', route: 'merchant', title: 'x' }).success, false);
    const state = WorkspaceStateSchema.parse({ panes: [pane], activePaneId: 'p1' });
    assert.equal(state.commandPaletteOpen, false);
    assert.equal(
      WorkspaceStateSchema.safeParse({
        panes: [pane, { ...pane, id: 'p2' }, { ...pane, id: 'p3' }, { ...pane, id: 'p4' }],
        activePaneId: 'p1',
      }).success,
      false,
      'max 3 panes',
    );
    ok('shared contract: WorkspacePane/WorkspaceState (max 3, route starts with /)');
  }

  // 3. Shell separation.
  {
    const webShell = readFileSync('apps/frontend/platform/presentation/web-shell.tsx', 'utf8');
    assert.ok(!webShell.includes('LiffProvider'), 'web shell has no LiffProvider');
    assert.ok(!webShell.includes('KeepAliveProvider'), 'web shell has no keep-alive');
    assert.ok(webShell.includes('WorkspaceHost'), 'web shell mounts the workspace host');

    const liffShell = readFileSync('apps/frontend/platform/presentation/liff-shell.tsx', 'utf8');
    assert.ok(liffShell.includes("useCapability('needsKeepAlive')"), 'keep-alive is capability-gated');

    const segment = readFileSync('apps/frontend/app/(liff)/layout.tsx', 'utf8');
    assert.ok(segment.includes('useShell'), 'segment layout resolves shell from policy');
    assert.ok(segment.includes('LiffShell') && segment.includes('WebShell'), 'one page, two shells');
    ok('shells: Web has no LINE baggage, LIFF gates keep-alive');
  }

  // 4. Capability rule inside workspace code (no raw UA / window.liff).
  {
    const files = walkFiles('apps/frontend/components/workspace').concat(
      walkFiles('apps/frontend/hooks').filter((file) => file.endsWith('useWorkspaceShortcuts.ts')),
    );
    assert.ok(files.length >= 4, 'workspace files exist');
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      assert.ok(!src.includes('navigator.userAgent'), `UA check leaked into ${file}`);
      assert.ok(!src.includes('window.liff'), `window.liff check leaked into ${file}`);
      assert.ok(!/from\s+['"]@line\/liff['"]/.test(src), `LINE SDK imported in ${file}`);
    }
    for (const file of ['CommandPalette.tsx', 'PrintAction.tsx']) {
      const src = readFileSync(`apps/frontend/components/workspace/${file}`, 'utf8');
      assert.ok(src.includes('useCapability'), `${file} is capability-driven`);
    }
    ok('capability rule: workspace branches on capabilities only');
  }

  // 5. One URL, one owner.
  {
    const duplicates = duplicatePageUrls();
    assert.deepEqual(duplicates, [], `duplicate page URLs: ${JSON.stringify(duplicates)}`);
    ok('route ownership: every URL resolves to exactly one page');
  }

  // 6. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-156-web-workspace.md'), 'ADR-156 exists');
    assert.ok(existsSync('Phases/phase_156:webapplication.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase156 contracts: ${passed} groups passed`);
}

main();
