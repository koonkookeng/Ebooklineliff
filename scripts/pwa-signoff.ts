// SSOT Phase 172 — Production Gate 100/100 evidence, scoring & sign-off engine
// Canonical: scripts/pwa-signoff.ts
// - Pure, dependency-free (node builtins only) so tests and Release Tooling can
//   import it without side effects.
// - Encodes the 5 gates x 20 points (4 criteria x 5 points each), the
//   zero-blocker rule, run metadata contract, artifact bundle contract and the
//   phased 5% → 25% → 50% → 100% rollout plan with kill-switch conditions.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type SignOffPersona = 'client' | 'creator' | 'admin';
export type SignOffShell = 'web-portal' | 'line-miniapp';
export type SignOffViewport = '390x844' | '1024x1366' | '1440x900';
export type GateId = 1 | 2 | 3 | 4 | 5;

export interface RunMetadata {
  commitSha: string;
  tenantId: string;
  persona: SignOffPersona;
  shell: SignOffShell;
  viewport: SignOffViewport;
  traceId: string;
}

export const REQUIRED_RUN_METADATA_FIELDS = [
  'commitSha',
  'tenantId',
  'persona',
  'shell',
  'viewport',
  'traceId',
] as const;

export const REQUIRED_ARTIFACTS = [
  'har-network-trace',
  'playwright-trace-screenshots',
  'lighthouse-json',
  'reader-heap-snapshot',
  'security-pdpa-audit-log',
] as const;

export type ArtifactKind = (typeof REQUIRED_ARTIFACTS)[number];

export interface EvidenceBundle {
  metadata: RunMetadata;
  artifacts: Partial<Record<ArtifactKind, string>>;
  p0Open: number;
  p1Open: number;
  staleFinancialCache: boolean;
  unmaskedPdpaInArtifacts: boolean;
  clientSideFinancialMath: boolean;
}

export interface GateCriterion {
  key: string;
  label: string;
  maxPoints: 5;
}

export interface GateDefinition {
  id: GateId;
  title: string;
  weight: 20;
  owner: string;
  blockConditions: readonly string[];
  criteria: readonly GateCriterion[];
}

export type GateScores = Record<GateId, number[]>;

export interface GateScoreResult {
  gateId: GateId;
  points: number;
  maxPoints: 20;
  blocked: boolean;
  blockers: string[];
  passed: boolean;
}

export interface ProductionScoreResult {
  score: number;
  maxScore: 100;
  passed: boolean;
  gateResults: GateScoreResult[];
  blockers: string[];
}

export interface RolloutStage {
  name: string;
  trafficPercent: number;
  durationMinutes: number | null;
  watch: readonly string[];
  rollbackOn: readonly string[];
}

export const GATE_DEFINITIONS: readonly GateDefinition[] = [
  {
    id: 1,
    title: 'PWA Installability & Standalone UX',
    weight: 20,
    owner: 'Mobile/PWA Lead',
    blockConditions: ['Manifest/SW/Offline failure'],
    criteria: [
      { key: 'manifest-theme', label: 'Manifest & Tenant Theme Injection', maxPoints: 5 },
      { key: 'sw-lifecycle', label: 'Service Worker Lifecycle & Canary Update', maxPoints: 5 },
      { key: 'safe-area', label: 'Safe-Area & Standalone Ergonomics', maxPoints: 5 },
      { key: 'offline-states', label: 'Offline Fallback & 5 Mandatory States', maxPoints: 5 },
    ],
  },
  {
    id: 2,
    title: 'Responsive Parity (390/1024/1440)',
    weight: 20,
    owner: 'UI/UX Lead',
    blockConditions: ['Horizontal overflow or touch target < 44px (Admin triage < 48px)'],
    criteria: [
      { key: 'no-overflow', label: 'Zero Horizontal Overflow', maxPoints: 5 },
      { key: 'touch-target', label: 'Touch Target & Spacing', maxPoints: 5 },
      { key: 'viewport-parity', label: 'Viewport Layout Parity', maxPoints: 5 },
      { key: 'nav-consistency', label: 'Cross-Persona Navigation Consistency', maxPoints: 5 },
    ],
  },
  {
    id: 3,
    title: 'Thin Frontend, SSOT & Zero Stale Finance',
    weight: 20,
    owner: 'Staff Frontend + FinOps',
    blockConditions: ['Financial cache or missing 6 Context Headers'],
    criteria: [
      { key: 'zero-cache-finance', label: 'Zero-Cache Financial Policy', maxPoints: 5 },
      { key: 'six-headers', label: '6 Context Headers Enforcement', maxPoints: 5 },
      { key: 'server-pricing', label: 'Server-Authoritative Pricing & Attribution', maxPoints: 5 },
      { key: 'stepup-idempotency', label: 'Step-Up Auth & Idempotency Guard', maxPoints: 5 },
    ],
  },
  {
    id: 4,
    title: 'App-Like Interactions & Notification Loop',
    weight: 20,
    owner: 'Product/Platform Eng',
    blockConditions: ['Push/Deep-Link wrong persona'],
    criteria: [
      { key: 'nav-gesture', label: 'Navigation & Gesture Fidelity', maxPoints: 5 },
      { key: 'push-vapid', label: 'Web Push & VAPID Lifecycle', maxPoints: 5 },
      { key: 'badge-deeplink', label: 'Badging & Deep-Link Routing', maxPoints: 5 },
      { key: 'haptics-quiet', label: 'Haptics & Quiet Hours', maxPoints: 5 },
    ],
  },
  {
    id: 5,
    title: 'Security, PDPA & Performance Budget',
    weight: 20,
    owner: 'SecOps + Perf Eng',
    blockConditions: ['RAM >= 30MB, LCP >= 2.5s, CLS >= 0.1, INP >= 200ms or PII leak'],
    criteria: [
      { key: 'reader-memory', label: 'Reader Memory & Media Budget', maxPoints: 5 },
      { key: 'pdpa-audit', label: 'Field-Level PDPA Masking & Audit', maxPoints: 5 },
      { key: 'web-vitals', label: 'Core Web Vitals & Bundle Budget', maxPoints: 5 },
      { key: 'tenant-secrets', label: 'Tenant Isolation & Secret Hygiene', maxPoints: 5 },
    ],
  },
] as const;

export const PERFORMANCE_BUDGETS = {
  lcpMs: 2500,
  cls: 0.1,
  inpMs: 200,
  firstLoadClientShellJsGzipKb: 180,
  readerPeakHeapMb: 30,
} as const;

export const ROLLOUT_PLAN: readonly RolloutStage[] = [
  {
    name: 'Canary 5% (Tenant Sandbox / Internal)',
    trafficPercent: 5,
    durationMinutes: 120,
    watch: ['traceId error rate', 'SW activation', 'push opt-in', 'HR-06 ±5% slip queue'],
    rollbackOn: ['P0', 'P1', 'Circuit Breaker Open'],
  },
  {
    name: 'Progressive 25%',
    trafficPercent: 25,
    durationMinutes: 120,
    watch: ['Web Vitals', 'DLQ/R2 telemetry', 'audit log'],
    rollbackOn: ['P0', 'P1', 'Circuit Breaker Open', 'stale finance cache'],
  },
  {
    name: 'Progressive 50%',
    trafficPercent: 50,
    durationMinutes: 180,
    watch: ['Web Vitals', 'DLQ/R2 telemetry', 'audit log', 'push delivery'],
    rollbackOn: ['P0', 'P1', 'Circuit Breaker Open', 'stale finance cache'],
  },
  {
    name: 'Full 100%',
    trafficPercent: 100,
    durationMinutes: null,
    watch: ['Web Vitals', 'DLQ/R2 telemetry', 'audit log', 'push delivery'],
    rollbackOn: ['P0', 'P1', 'Circuit Breaker Open', 'stale finance cache'],
  },
];

export function validateRunMetadata(input: Partial<RunMetadata>): {
  valid: boolean;
  missing: string[];
  errors: string[];
} {
  const missing = REQUIRED_RUN_METADATA_FIELDS.filter(
    (field) => typeof input[field] !== 'string' || (input[field] as string).trim().length === 0,
  );
  const errors: string[] = [];
  if (input.persona && !['client', 'creator', 'admin'].includes(input.persona)) {
    errors.push('persona must be client|creator|admin');
  }
  if (input.shell && !['web-portal', 'line-miniapp'].includes(input.shell)) {
    errors.push('shell must be web-portal|line-miniapp');
  }
  if (input.viewport && !['390x844', '1024x1366', '1440x900'].includes(input.viewport)) {
    errors.push('viewport must be 390x844|1024x1366|1440x900');
  }
  if (input.commitSha && !/^[0-9a-f]{7,40}$/i.test(input.commitSha)) {
    errors.push('commitSha must be a git SHA');
  }
  return { valid: missing.length === 0 && errors.length === 0, missing, errors };
}

export function missingArtifacts(artifacts: Partial<Record<ArtifactKind, string>>): string[] {
  return REQUIRED_ARTIFACTS.filter((kind) => {
    const value = artifacts[kind];
    return typeof value !== 'string' || value.trim().length === 0;
  });
}

export function evaluateZeroBlockers(evidence: EvidenceBundle): { passed: boolean; blockers: string[] } {
  const blockers: string[] = [];
  if (evidence.p0Open > 0) blockers.push(`P0 open: ${evidence.p0Open}`);
  if (evidence.p1Open > 0) blockers.push(`P1 open: ${evidence.p1Open}`);
  if (evidence.staleFinancialCache) blockers.push('Stale financial cache detected');
  if (evidence.unmaskedPdpaInArtifacts) blockers.push('Unmasked PDPA in screenshot/log');
  if (evidence.clientSideFinancialMath) {
    blockers.push('Client-side Bundle/WHT/CV-PV calculation detected');
  }
  const meta = validateRunMetadata(evidence.metadata);
  if (!meta.valid) {
    blockers.push(...meta.missing.map((f) => `Missing run metadata: ${f}`));
    blockers.push(...meta.errors);
  }
  for (const artifact of missingArtifacts(evidence.artifacts)) {
    blockers.push(`Missing artifact: ${artifact}`);
  }
  return { passed: blockers.length === 0, blockers };
}

/** A criterion receiving < 5/5 blocks the gate immediately (spec §0). */
export function scoreGate(gateId: GateId, criteriaScores: readonly number[]): GateScoreResult {
  const definition = GATE_DEFINITIONS.find((gate) => gate.id === gateId);
  if (!definition) {
    return { gateId, points: 0, maxPoints: 20, blocked: true, blockers: ['Unknown gate'], passed: false };
  }
  const blockers: string[] = [];
  let points = 0;
  definition.criteria.forEach((criterion, index) => {
    const raw = criteriaScores[index];
    const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
    const clamped = Math.max(0, Math.min(criterion.maxPoints, value));
    points += clamped;
    if (clamped < criterion.maxPoints) {
      blockers.push(`${criterion.label}: ${clamped}/${criterion.maxPoints}`);
    }
  });
  const blocked = blockers.length > 0;
  return {
    gateId,
    points,
    maxPoints: 20,
    blocked,
    blockers,
    passed: !blocked && points === 20,
  };
}

export function calculateProductionScore(
  scores: GateScores,
  evidence?: EvidenceBundle,
): ProductionScoreResult {
  const gateResults = GATE_DEFINITIONS.map((gate) =>
    scoreGate(gate.id, scores[gate.id] ?? []),
  );
  const blockers: string[] = [];
  for (const result of gateResults) {
    if (result.blocked) blockers.push(`Gate ${result.gateId}: ${result.blockers.join('; ')}`);
  }
  if (evidence) {
    const zero = evaluateZeroBlockers(evidence);
    if (!zero.passed) blockers.push(...zero.blockers);
  }
  const score = gateResults.reduce((sum, result) => sum + result.points, 0);
  const passed =
    blockers.length === 0 &&
    score === 100 &&
    gateResults.every((result) => result.passed && result.points === 20);
  return {
    score,
    maxScore: 100,
    passed,
    gateResults,
    blockers,
  };
}

export interface SignOffEvidenceFlags {
  p0Open: number;
  p1Open: number;
  staleFinancialCache: boolean;
  unmaskedPdpaInArtifacts: boolean;
  clientSideFinancialMath: boolean;
}

export interface SignOffScoresInput {
  scores: GateScores;
  evidence: EvidenceBundle;
}

export type FlatSignOffInput = EvidenceBundle & { scores: GateScores };
export type SignOffInput = SignOffScoresInput | FlatSignOffInput;

export interface ArtifactHashResult {
  sha256: string;
  source: 'file' | 'declared-path';
}

/**
 * Compute the SHA-256 of an artifact. When the file exists on disk its real
 * bytes are hashed; otherwise a deterministic fingerprint of the declared path
 * is returned and `source` is marked `declared-path` so
 * `verifyArtifactBundle` can block on the missing file.
 */
export function artifactSha256(path: string): ArtifactHashResult {
  const value = typeof path === 'string' ? path.trim() : '';
  try {
    if (value.length > 0 && existsSync(value) && statSync(value).isFile()) {
      return {
        sha256: createHash('sha256').update(readFileSync(value)).digest('hex'),
        source: 'file',
      };
    }
  } catch {
    // fall through to declared-path fingerprint
  }
  return {
    sha256: createHash('sha256').update(`declared-path:${value}`).digest('hex'),
    source: 'declared-path',
  };
}

export function buildEvidenceFlags(evidence: EvidenceBundle): SignOffEvidenceFlags {
  return {
    p0Open: Number.isFinite(evidence.p0Open) ? Math.max(0, evidence.p0Open) : 0,
    p1Open: Number.isFinite(evidence.p1Open) ? Math.max(0, evidence.p1Open) : 0,
    staleFinancialCache: Boolean(evidence.staleFinancialCache),
    unmaskedPdpaInArtifacts: Boolean(evidence.unmaskedPdpaInArtifacts),
    clientSideFinancialMath: Boolean(evidence.clientSideFinancialMath),
  };
}

/**
 * Accept both the documented flat EvidenceBundle+`scores` shape and the legacy
 * `{ scores, evidence }` wrapper. Throws a descriptive error when required
 * top-level fields are absent so the CLI fails fast instead of crashing.
 */
export function normalizeSignOffInput(raw: unknown): SignOffScoresInput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Evidence input must be a JSON object');
  }
  const record = raw as Record<string, unknown>;
  const wrapped = record.evidence && typeof record.evidence === 'object' && !Array.isArray(record.evidence);
  const evidenceRecord = (wrapped ? record.evidence : record) as Record<string, unknown>;
  const scores = record.scores;
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
    throw new Error('Evidence input is missing "scores" (GateScores object keyed by 1..5)');
  }
  if (!evidenceRecord.metadata || typeof evidenceRecord.metadata !== 'object') {
    throw new Error('Evidence input is missing "metadata"');
  }
  if (
    !evidenceRecord.artifacts ||
    typeof evidenceRecord.artifacts !== 'object' ||
    Array.isArray(evidenceRecord.artifacts)
  ) {
    throw new Error('Evidence input is missing "artifacts"');
  }
  const evidence: EvidenceBundle = {
    metadata: evidenceRecord.metadata as RunMetadata,
    artifacts: evidenceRecord.artifacts as Partial<Record<ArtifactKind, string>>,
    p0Open: typeof evidenceRecord.p0Open === 'number' ? evidenceRecord.p0Open : 0,
    p1Open: typeof evidenceRecord.p1Open === 'number' ? evidenceRecord.p1Open : 0,
    staleFinancialCache: evidenceRecord.staleFinancialCache === true,
    unmaskedPdpaInArtifacts: evidenceRecord.unmaskedPdpaInArtifacts === true,
    clientSideFinancialMath: evidenceRecord.clientSideFinancialMath === true,
  };
  return { scores: scores as GateScores, evidence };
}

export function computeEvidenceDigest(input: {
  generatedAt: string;
  metadata: RunMetadata;
  gates: readonly GateScoreResult[];
  blockers: readonly string[];
  score: number;
  artifactsSha256: Record<string, string>;
  evidenceFlags: SignOffEvidenceFlags;
}): string {
  const orderedHashes: Record<string, string> = {};
  for (const kind of REQUIRED_ARTIFACTS) {
    orderedHashes[kind] = input.artifactsSha256[kind] ?? '';
  }
  const canonical = JSON.stringify({
    generatedAt: input.generatedAt,
    metadata: input.metadata,
    gates: input.gates,
    blockers: input.blockers,
    score: input.score,
    artifactsSha256: orderedHashes,
    evidenceFlags: input.evidenceFlags,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

export function buildSignOffReport(input: {
  scores: GateScores;
  evidence: EvidenceBundle;
  generatedAt?: string;
}): {
  generatedAt: string;
  metadata: RunMetadata;
  score: number;
  passed: boolean;
  blockers: string[];
  gates: GateScoreResult[];
  artifactsSha256: Record<string, string>;
  artifactHashSources: Record<string, ArtifactHashResult['source']>;
  evidenceFlags: SignOffEvidenceFlags;
  rolloutPlan: readonly RolloutStage[];
  evidenceDigest: string;
} {
  const result = calculateProductionScore(input.scores, input.evidence);
  const artifactsSha256: Record<string, string> = {};
  const artifactHashSources: Record<string, ArtifactHashResult['source']> = {};
  for (const kind of REQUIRED_ARTIFACTS) {
    const value = input.evidence.artifacts[kind];
    if (typeof value === 'string' && value.trim().length > 0) {
      const hashed = artifactSha256(value);
      artifactsSha256[kind] = hashed.sha256;
      artifactHashSources[kind] = hashed.source;
    }
  }
  const evidenceFlags = buildEvidenceFlags(input.evidence);
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const evidenceDigest = computeEvidenceDigest({
    generatedAt,
    metadata: input.evidence.metadata,
    gates: result.gateResults,
    blockers: result.blockers,
    score: result.score,
    artifactsSha256,
    evidenceFlags,
  });
  return {
    generatedAt,
    metadata: input.evidence.metadata,
    score: result.score,
    passed: result.passed,
    blockers: result.blockers,
    gates: result.gateResults,
    artifactsSha256,
    artifactHashSources,
    evidenceFlags,
    rolloutPlan: ROLLOUT_PLAN,
    evidenceDigest,
  };
}

export function verifyArtifactBundle(paths: Partial<Record<ArtifactKind, string>>): {
  complete: boolean;
  missing: string[];
  missingFiles: string[];
} {
  const missing = missingArtifacts(paths);
  const missingFiles: string[] = [];
  for (const kind of REQUIRED_ARTIFACTS) {
    const file = paths[kind];
    if (typeof file !== 'string' || file.trim().length === 0) continue;
    let isFile = false;
    try {
      isFile = existsSync(file) && statSync(file).isFile();
    } catch {
      isFile = false;
    }
    if (!isFile && !missingFiles.includes(file)) missingFiles.push(file);
  }
  return { complete: missing.length === 0 && missingFiles.length === 0, missing, missingFiles };
}

const USAGE = `Usage: tsx scripts/pwa-signoff.ts [--input <evidence.json>] [--output <report.json>]

Reads an EvidenceBundle JSON ({ metadata, artifacts, p0Open, p1Open,
staleFinancialCache, unmaskedPdpaInArtifacts, clientSideFinancialMath, scores })
or the wrapped { scores, evidence } form and prints the 100/100 sign-off report.
Exits 1 when the gate is blocked or any required artifact file is missing.`;

function parseArgs(argv: string[]): { inputPath?: string; outputPath?: string } {
  const parsed: { inputPath?: string; outputPath?: string } = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      process.exit(0);
    }
    if (arg === '--input' || arg === '--output') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${arg}`);
      }
      if (arg === '--input') parsed.inputPath = value;
      else parsed.outputPath = value;
      i += 1;
      continue;
    }
    if (arg.startsWith('--input=')) {
      parsed.inputPath = arg.slice('--input='.length);
      continue;
    }
    if (arg.startsWith('--output=')) {
      parsed.outputPath = arg.slice('--output='.length);
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  return parsed;
}

function main(argv: string[]): void {
  let args: { inputPath?: string; outputPath?: string };
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    console.error(USAGE);
    process.exit(1);
  }
  const { inputPath, outputPath } = args;
  if (!inputPath) {
    console.error(USAGE);
    process.exit(1);
  }
  if (!existsSync(inputPath)) {
    console.error(`Evidence file not found: ${inputPath}`);
    process.exit(1);
  }
  let normalized: SignOffScoresInput;
  try {
    const raw = JSON.parse(readFileSync(inputPath, 'utf8')) as unknown;
    normalized = normalizeSignOffInput(raw);
  } catch (err) {
    console.error(`Invalid evidence file: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
  const bundleCheck = verifyArtifactBundle(normalized.evidence.artifacts);
  const report = buildSignOffReport(normalized);
  if (!bundleCheck.complete) {
    report.passed = false;
    report.blockers.push(
      ...bundleCheck.missing.map((m) => `Missing artifact: ${m}`),
      ...bundleCheck.missingFiles.map((f) => `Artifact file not found: ${f}`),
    );
    report.evidenceDigest = computeEvidenceDigest({
      generatedAt: report.generatedAt,
      metadata: report.metadata,
      gates: report.gates,
      blockers: report.blockers,
      score: report.score,
      artifactsSha256: report.artifactsSha256,
      evidenceFlags: report.evidenceFlags,
    });
  }
  const serialized = JSON.stringify(report, null, 2);
  if (outputPath) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, serialized);
  } else {
    console.log(serialized);
  }
  console.log(
    report.passed
      ? `\n✅ PWA Production Gate: ${report.score}/100 — APPROVED`
      : `\n⛔ PWA Production Gate: ${report.score}/100 — BLOCKED\n${report.blockers.join('\n')}`,
  );
  process.exit(report.passed ? 0 : 1);
}

if (process.argv[1] && /(^|\/)pwa-signoff\.(ts|js|mjs|cjs)$/.test(process.argv[1])) {
  main(process.argv.slice(2));
}
