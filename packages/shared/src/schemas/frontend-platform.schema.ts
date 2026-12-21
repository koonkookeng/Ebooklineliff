// SSOT Phase 140 (WLF) §3.1 — Dual-shell platform capability contract
// Canonical: packages/shared/src/schemas/frontend-platform.schema.ts
// - RuntimeEnvironment is owned by viewport-contract (Phase 056); this file
//   reuses it instead of declaring a second enum (Zero Redundant policy).
// - Capability flags are the only source components may branch on; raw
//   user-agent / window.liff checks stay inside the infrastructure adapter.
import { z } from 'zod';
import { RuntimeEnvironmentEnum } from './viewport-contract';

export const PlatformKindEnum = z.enum(['LINE_LIFF', 'WEB']);
export type PlatformKind = z.infer<typeof PlatformKindEnum>;

/** Initial JS budgets per shell (KB, gzip). */
export const FRONTEND_INITIAL_JS_BUDGET_KB = {
  LINE_LIFF: 180,
  WEB: 250,
} as const satisfies Record<PlatformKind, number>;

export const CapabilityFlagsSchema = z.object({
  platform: PlatformKindEnum,
  environment: RuntimeEnvironmentEnum,
  canUseLiffSdk: z.boolean(),
  canShareViaLine: z.boolean(),
  canPickImageNatively: z.boolean(),
  canUseCamera: z.boolean(),
  canUseClipboard: z.boolean(),
  canInstallPwa: z.boolean(),
  canUseMultiPane: z.boolean(),
  canPrint: z.boolean(),
  canUseKeyboardShortcuts: z.boolean(),
  needsKeepAlive: z.boolean(),
  maxRamBudgetMB: z.number().int().positive(),
  maxInitialJsKb: z.number().int().positive(),
});
export type CapabilityFlags = z.infer<typeof CapabilityFlagsSchema>;

export const PlatformContextSchema = z.object({
  flags: CapabilityFlagsSchema,
  liffId: z.string().nullable(),
  tenantId: z.string().min(1),
  isReady: z.boolean(),
});
export type PlatformContext = z.infer<typeof PlatformContextSchema>;

/** LINE in-app environments map to the LIFF shell; everything else is Web. */
export function platformKindForEnvironment(
  environment: z.infer<typeof RuntimeEnvironmentEnum>,
): PlatformKind {
  return environment.startsWith('LINE_LIFF') ? 'LINE_LIFF' : 'WEB';
}
