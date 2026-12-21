// Side-effect module: load reflect-metadata from the backend workspace before
// NestJS decorators are evaluated by contract scripts run from the repo root.
import { createRequire } from 'node:module';

createRequire(`${process.cwd()}/apps/backend/package.json`)('reflect-metadata');
