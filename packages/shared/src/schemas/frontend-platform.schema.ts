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

// ---------- Phase 156: desktop workspace panes (client state only) ----------
export const WorkspacePaneSchema = z.object({
  id: z.string().min(1),
  route: z.string().startsWith('/'),
  title: z.string().min(1),
  pinned: z.boolean().default(false),
});
export type WorkspacePane = z.infer<typeof WorkspacePaneSchema>;

// ---------- Phase 166: design system contract (parity mirror of CSS tokens) ----------
export const BreakpointEnum = z.enum(['SM', 'MD', 'LG', 'XL', 'XXL']);
export type Breakpoint = z.infer<typeof BreakpointEnum>;

export const NavTabSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  href: z.string().startsWith('/'),
  icon: z.string().min(1),
  requiresAuth: z.boolean().default(false),
});
export type NavTab = z.infer<typeof NavTabSchema>;

/** Mirrors the real token values in apps/frontend/styles/globals.css. */
export const DesignTokenSetSchema = z.object({
  primary: z.string().min(4),
  secondary: z.string().min(4),
  accent: z.string().min(4),
  background: z.string().min(4),
  foreground: z.string().min(4),
  radius: z.string().min(1),
  fontTenant: z.string().min(1),
});
export type DesignTokenSet = z.infer<typeof DesignTokenSetSchema>;

export const WorkspaceStateSchema = z.object({
  panes: z.array(WorkspacePaneSchema).max(3),
  activePaneId: z.string().min(1).nullable(),
  commandPaletteOpen: z.boolean().default(false),
});
export type WorkspaceState = z.infer<typeof WorkspaceStateSchema>;

/** LINE in-app environments map to the LIFF shell; everything else is Web. */
export function platformKindForEnvironment(
  environment: z.infer<typeof RuntimeEnvironmentEnum>,
): PlatformKind {
  return environment.startsWith('LINE_LIFF') ? 'LINE_LIFF' : 'WEB';
}
