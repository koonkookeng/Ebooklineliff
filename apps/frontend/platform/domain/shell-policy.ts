// SSOT Phase 140 (WLF) §6.3 — route ownership / shell policy
// Canonical: apps/frontend/platform/domain/shell-policy.ts
// A route may be forced to a shell (web workspace or LIFF-first); otherwise
// the runtime environment decides. Pure string matching, no I/O.
import { platformKindForEnvironment, type PlatformKind, type RuntimeEnvironment } from '@repo/shared';

export type ShellKind = PlatformKind;

/** Desktop/back-office surfaces always render the Web workspace shell. */
export const WEB_ONLY_PREFIXES = [
  '/admin',
  '/dashboard',
  '/super-admin',
  '/merchant',
  '/studio',
  '/builder',
  '/payout-center',
  '/financial-clearinghouse',
  '/fulfillment',
  '/inventory',
  '/seller',
  '/users',
] as const;

/** Reader/player surfaces prefer the lightweight LIFF shell. */
export const LIFF_FIRST_PREFIXES = ['/reader', '/player', '/quiz'] as const;

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function resolveShell(environment: RuntimeEnvironment, pathname: string): ShellKind {
  if (WEB_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) return 'WEB';
  if (LIFF_FIRST_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) return 'LINE_LIFF';
  return platformKindForEnvironment(environment);
}
