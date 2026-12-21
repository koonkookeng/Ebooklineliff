// Resolve backend workspace dependencies for root-level contract scripts.
// pnpm's isolated linker keeps backend deps under apps/backend/node_modules,
// so scripts executed from the repo root require them via that workspace.
import { createRequire } from 'node:module';

export const backendRequire = createRequire(`${process.cwd()}/apps/backend/package.json`);
