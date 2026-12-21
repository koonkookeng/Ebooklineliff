// SSOT Phase 135 §11.9 — zero-dep .env loader for the NestJS backend
// Canonical: apps/backend/src/infra/config/env-loader.ts
// - Next.js loads .env for the frontend automatically; the backend had no
//   loader, so `pnpm dev` could start without DATABASE_URL/JWT_SECRET.
// - Precedence: real process env > .env.local > .env (first file wins per key;
//   existing non-empty variables are never overridden).
// - Production is skipped by default (containers/secret managers inject env);
//   ENV_LOADER_FORCE=true overrides.
// - Pure parser/apply helpers are exported for contract tests. Zero new deps.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const DEFAULT_ENV_FILES = ['.env.local', '.env'] as const;

/**
 * Monorepo-friendly lookup: tasks run with cwd = workspace package
 * (apps/backend), while the shared .env lives at the repo root. Walk up
 * until a candidate file is found; fall back to the original directory.
 */
function findEnvDir(start: string, files: readonly string[]): string {
  let dir = resolve(start);
  for (;;) {
    if (files.some((file) => existsSync(resolve(dir, file)))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return resolve(start);
    dir = parent;
  }
}

/** Minimal dotenv grammar: comments, blank lines, `export KEY=`, quotes. */
export function parseDotEnv(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const body = line.startsWith('export ') ? line.slice('export '.length).trim() : line;
    const eq = body.indexOf('=');
    if (eq <= 0) continue;
    const key = body.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = body.slice(eq + 1).trim();
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1);
    } else {
      const inlineComment = value.search(/\s#/);
      if (inlineComment >= 0) value = value.slice(0, inlineComment).trim();
    }
    out[key] = value;
  }
  return out;
}

/** Fill only missing/empty keys; never overrides a real environment value. */
export function applyEnv(
  parsed: Record<string, string>,
  target: Record<string, string | undefined> = process.env,
): { applied: number; skipped: number } {
  let applied = 0;
  let skipped = 0;
  for (const [key, value] of Object.entries(parsed)) {
    const existing = target[key];
    if (existing !== undefined && existing !== '') {
      skipped++;
      continue;
    }
    target[key] = value;
    applied++;
  }
  return { applied, skipped };
}

export interface LoadedEnvFile {
  path: string;
  applied: number;
  skipped: number;
}

export interface LoadEnvResult {
  loaded: LoadedEnvFile[];
  skippedProduction: boolean;
}

export interface LoadEnvOptions {
  baseDir?: string;
  files?: readonly string[];
  target?: Record<string, string | undefined>;
  nodeEnv?: string;
  force?: boolean;
}

/** Read the candidate files (in precedence order) into the target env. */
export function loadEnvFiles(options: LoadEnvOptions = {}): LoadEnvResult {
  const files = options.files ?? DEFAULT_ENV_FILES;
  const baseDir = options.baseDir ?? findEnvDir(process.cwd(), files);
  const target = options.target ?? process.env;
  const nodeEnv = options.nodeEnv ?? target.NODE_ENV ?? 'development';
  const force = options.force ?? target.ENV_LOADER_FORCE === 'true';
  if (nodeEnv === 'production' && !force) return { loaded: [], skippedProduction: true };
  const loaded: LoadedEnvFile[] = [];
  for (const file of files) {
    const path = resolve(baseDir, file);
    if (!existsSync(path)) continue;
    const { applied, skipped } = applyEnv(parseDotEnv(readFileSync(path, 'utf8')), target);
    loaded.push({ path, applied, skipped });
  }
  return { loaded, skippedProduction: false };
}
