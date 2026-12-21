// SSOT Phase 140 (WLF) §6.1 — pure platform capability resolver
// Canonical: apps/frontend/platform/domain/capabilities.ts
// Capability flags are derived only from the shared RuntimeEnvironment
// contract; no user-agent or window.liff access happens here.
import {
  CapabilityFlagsSchema,
  FRONTEND_INITIAL_JS_BUDGET_KB,
  platformKindForEnvironment,
  ramBudgetFor,
  type CapabilityFlags,
  type RuntimeEnvironment,
} from '@repo/shared';

export function resolvePlatformCapabilities(environment: RuntimeEnvironment): CapabilityFlags {
  const platform = platformKindForEnvironment(environment);
  const isLiff = platform === 'LINE_LIFF';
  const isMobile = environment === 'LINE_LIFF_MOBILE' || environment === 'WEB_MOBILE_PWA';
  const isWebDesktop = environment === 'WEB_DESKTOP_WORKSPACE';

  return CapabilityFlagsSchema.parse({
    platform,
    environment,
    canUseLiffSdk: isLiff,
    canShareViaLine: isLiff,
    canPickImageNatively: isLiff,
    canUseCamera: isMobile,
    canUseClipboard: true,
    canInstallPwa: !isLiff,
    canUseMultiPane: isWebDesktop,
    canPrint: !isLiff,
    canUseKeyboardShortcuts: !isLiff,
    needsKeepAlive: isLiff,
    maxRamBudgetMB: ramBudgetFor(isLiff),
    maxInitialJsKb: FRONTEND_INITIAL_JS_BUDGET_KB[platform],
  });
}
