// SSOT Phase 156 §6.2 (Task 4) — workspace keyboard shortcuts
// Canonical: apps/frontend/hooks/useWorkspaceShortcuts.ts
// - Binds only when the capability contract grants keyboard shortcuts (Web
//   desktop); LINE never gets these bindings.
// - Handlers are read through a ref so rebinding happens only on capability
//   change, not on every render of the caller.
'use client';

import { useEffect, useRef } from 'react';
import { useCapability } from '../platform/application/use-capability';

export interface WorkspaceShortcutHandlers {
  onCommandPalette?: () => void;
  onPrint?: () => void;
  onHelp?: () => void;
  onEscape?: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return (
    element.tagName === 'INPUT' ||
    element.tagName === 'TEXTAREA' ||
    element.tagName === 'SELECT' ||
    element.isContentEditable
  );
}

export function useWorkspaceShortcuts(handlers: WorkspaceShortcutHandlers): void {
  const canUseKeyboardShortcuts = useCapability('canUseKeyboardShortcuts');
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (canUseKeyboardShortcuts !== true) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (modifier && key === 'k') {
        event.preventDefault();
        handlersRef.current.onCommandPalette?.();
        return;
      }
      if (modifier && key === 'p') {
        event.preventDefault();
        handlersRef.current.onPrint?.();
        return;
      }
      if (event.key === 'Escape') {
        handlersRef.current.onEscape?.();
        return;
      }
      if (event.key === '?' && !isTypingTarget(event.target)) {
        event.preventDefault();
        handlersRef.current.onHelp?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUseKeyboardShortcuts]);
}

export default useWorkspaceShortcuts;
