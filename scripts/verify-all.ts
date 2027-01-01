// SSOT Phase 136 §10/§3.1 — unified verification pipeline
// Canonical: scripts/verify-all.ts
// - One command runs every quality gate in a deterministic order:
//   Prisma validate -> backend tsc -> frontend tsc -> bundle/RAM guard ->
//   every scripts/test-phase*-contracts.ts suite.
// - Pure orchestration (buildSteps/runAll/summarize) is exported and
//   dependency-injected so scripts/test-phase136-contracts.ts can prove the
//   exit-code and aggregation logic without executing 135 suites.
// - Zero new deps (node:child_process only). Never auto-runs on import.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { delimiter } from 'node:path';

export const TSX = 'node_modules/tsx/dist/cli.mjs';
export const TSC = 'node_modules/typescript/bin/tsc';
export const PRISMA = 'node_modules/prisma/build/index.js';
/** Contract suites are DB-free; Prisma validate only needs a well-formed URL. */
export const VALIDATE_DATABASE_URL = 'postgresql://verify:verify@localhost:5432/verify';

export interface VerifyStep {
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export type StepStatus = 'PASS' | 'FAIL';

export interface StepResult {
  name: string;
  status: StepStatus;
  durationMs: number;
  output?: string;
}

/** All root contract scripts, sorted (001, 003-004, ..., 131-web-auth). */
export function contractScripts(scriptsDir = 'scripts'): string[] {
  return readdirSync(scriptsDir)
    .filter((file) => /^test-phase[\w-]+-contracts\.ts$/.test(file))
    .sort()
    .map((file) => `${scriptsDir}/${file}`);
}

/** Deterministic gate order: static gates first, then every contract suite. */
export function buildSteps(scriptsDir = 'scripts'): VerifyStep[] {
  return [
    {
      name: 'prisma-validate',
      command: process.execPath,
      args: [PRISMA, 'validate', '--schema', 'packages/db/prisma/schema.prisma'],
      env: { DATABASE_URL: VALIDATE_DATABASE_URL },
    },
    { name: 'tsc-backend', command: process.execPath, args: [TSC, '--noEmit', '-p', 'apps/backend/tsconfig.json'] },
    { name: 'tsc-frontend', command: process.execPath, args: [TSC, '--noEmit', '-p', 'apps/frontend/tsconfig.json'] },
    { name: 'bundle-guard', command: process.execPath, args: [TSX, 'scripts/check-bundle-size.ts'] },
    ...contractScripts(scriptsDir).map((script) => ({
      name: script.replace(/^scripts\//, '').replace(/\.ts$/, ''),
      command: process.execPath,
      args: [TSX, script],
    })),
  ];
}

export type StepRunner = (step: VerifyStep) => { status: StepStatus; output?: string; durationMs?: number };

/** Runs every step (no fail-fast: one report lists all broken gates). */
export function runAll(steps: readonly VerifyStep[], runner: StepRunner): StepResult[] {
  return steps.map((step) => {
    const started = Date.now();
    const result = runner(step);
    return {
      name: step.name,
      status: result.status,
      output: result.output,
      durationMs: result.durationMs ?? Date.now() - started,
    };
  });
}

export interface VerifySummary {
  text: string;
  exitCode: 0 | 1;
  passed: number;
  failed: number;
  failedNames: string[];
}

/** Aggregate results into a report + process exit code. */
export function summarize(results: readonly StepResult[]): VerifySummary {
  const failed = results.filter((r) => r.status === 'FAIL');
  const passed = results.length - failed.length;
  const lines = [
    '--- Verification summary ---',
    ...results.map((r) => `${r.status === 'PASS' ? '✓' : '✗'} ${r.name} (${r.durationMs}ms)`),
    `Total: ${results.length} | Passed: ${passed} | Failed: ${failed.length}`,
  ];
  if (failed.length > 0) lines.push(`Failed gates: ${failed.map((r) => r.name).join(', ')}`);
  return {
    text: lines.join('\n'),
    exitCode: failed.length > 0 ? 1 : 0,
    passed,
    failed: failed.length,
    failedNames: failed.map((r) => r.name),
  };
}

/** Real runner: child process, captured output, failure keeps the tail. */
// pnpm keeps workspace deps out of the root node_modules; contract suites that
// import backend/frontend modules (Nest/Next) need the workspace bins on
// NODE_PATH when spawned from the repo root.
const WORKSPACE_NODE_PATH = ['apps/backend/node_modules', 'apps/frontend/node_modules'].join(delimiter);

export const execRunner: StepRunner = (step) => {
  const started = Date.now();
  try {
    execFileSync(step.command, step.args, {
      env: {
        ...process.env,
        ...step.env,
        NODE_PATH: process.env.NODE_PATH
          ? `${WORKSPACE_NODE_PATH}${delimiter}${process.env.NODE_PATH}`
          : WORKSPACE_NODE_PATH,
      },
      stdio: 'pipe',
      encoding: 'utf8',
    });
    return { status: 'PASS', durationMs: Date.now() - started };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    const output = `${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim() || e.message || 'unknown failure';
    const tail = output.split('\n').slice(-25).join('\n');
    return { status: 'FAIL', output: tail, durationMs: Date.now() - started };
  }
};

function main(): void {
  const steps = buildSteps();
  console.log(`[verify-all] running ${steps.length} gates (${steps.length - 4} contract suites)...`);
  const results = runAll(steps, execRunner);
  for (const result of results) {
    if (result.status === 'FAIL' && result.output) console.error(`\n[verify-all] ${result.name} failed:\n${result.output}`);
  }
  const summary = summarize(results);
  console.log(`\n${summary.text}`);
  process.exit(summary.exitCode);
}

// Run only when executed directly (`tsx scripts/verify-all.ts`).
if (process.argv[1] && /(^|\/)verify-all\.(ts|js|mjs|cjs)$/.test(process.argv[1])) {
  main();
}
