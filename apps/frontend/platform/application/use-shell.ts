// SSOT Phase 140 (WLF) §6.3 — shell resolution hook
// Canonical: apps/frontend/platform/application/use-shell.ts
'use client';

import { usePathname } from 'next/navigation';
import { usePlatform } from './platform-context';
import { resolveShell, type ShellKind } from '../domain/shell-policy';

export function useShell(): ShellKind | null {
  const platform = usePlatform();
  const pathname = usePathname() ?? '/';
  if (!platform) return null;
  return resolveShell(platform.flags.environment, pathname);
}
