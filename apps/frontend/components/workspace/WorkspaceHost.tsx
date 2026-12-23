// SSOT Phase 156 §6.2 (Task 4/8) — Web workspace host
// Canonical: apps/frontend/components/workspace/WorkspaceHost.tsx
// - Mounts the command palette, keyboard shortcuts and the shortcut help on
//   every Web page. In LINE (or a mobile browser) every piece is inert because
//   the capability contract denies keyboard shortcuts.
// - Navigation actions only push existing routes; no business logic here.
'use client';

import React, { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { CommandPalette, type CommandAction } from './CommandPalette';
import { useWorkspaceShortcuts } from '../../hooks/useWorkspaceShortcuts';
import styles from './workspace.module.css';

const WORKSPACE_ROUTES: Array<{ href: string; label: string }> = [
  { href: '/storefront', label: 'ไปหน้าร้านค้า' },
  { href: '/library', label: 'คลังของฉัน' },
  { href: '/orders', label: 'คำสั่งซื้อ' },
  { href: '/wallet', label: 'กระเป๋าเงิน' },
  { href: '/merchant', label: 'Merchant dashboard' },
  { href: '/admin/users', label: 'จัดการผู้ใช้ (Admin)' },
];

export function WorkspaceHost({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useWorkspaceShortcuts({
    onCommandPalette: () => setPaletteOpen(true),
    onPrint: () => window.print(),
    onHelp: () => setHelpOpen((value) => !value),
    onEscape: () => {
      setPaletteOpen(false);
      setHelpOpen(false);
    },
  });

  const actions = useMemo<CommandAction[]>(
    () => [
      ...WORKSPACE_ROUTES.map((route) => ({
        id: `go:${route.href}`,
        label: route.label,
        hint: route.href,
        onSelect: () => router.push(route.href),
      })),
      { id: 'print', label: 'พิมพ์หน้านี้', hint: '⌘/Ctrl + P', onSelect: () => window.print() },
    ],
    [router],
  );

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  return (
    <>
      {children}
      <CommandPalette open={paletteOpen} onClose={closePalette} actions={actions} />
      {helpOpen && (
        <div className={styles.help} role="dialog" aria-label="Keyboard shortcuts">
          <p className={styles.helpTitle}>Keyboard shortcuts</p>
          <ul className={styles.helpList}>
            <li>⌘/Ctrl + K — command palette</li>
            <li>⌘/Ctrl + P — print</li>
            <li>? — toggle this help</li>
            <li>Esc — close</li>
          </ul>
        </div>
      )}
    </>
  );
}

export default WorkspaceHost;
