// SSOT Phase 156 §6.2 (Task 4) — command palette (Web workspace only)
// Canonical: apps/frontend/components/workspace/CommandPalette.tsx
// - Renders only when canUseKeyboardShortcuts=true; focus moves to the input,
//   Esc/backdrop closes, Enter runs the first filtered action.
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCapability } from '../../platform/application/use-capability';
import styles from './workspace.module.css';

export interface CommandAction {
  id: string;
  label: string;
  hint?: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: CommandAction[];
}) {
  const canUseKeyboardShortcuts = useCapability('canUseKeyboardShortcuts');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      inputRef.current?.focus();
    }
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return actions;
    return actions.filter((action) => action.label.toLowerCase().includes(needle));
  }, [actions, query]);

  if (canUseKeyboardShortcuts !== true || !open) return null;

  const select = (action: CommandAction) => {
    action.onSelect();
    onClose();
  };

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.palette} role="dialog" aria-modal="true" aria-label="Command palette">
        <input
          ref={inputRef}
          className={styles.input}
          value={query}
          placeholder="ค้นหาคำสั่ง..."
          aria-label="ค้นหาคำสั่ง"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              onClose();
            }
            if (event.key === 'Enter' && filtered[0]) {
              event.preventDefault();
              select(filtered[0]);
            }
          }}
        />
        <ul className={styles.list}>
          {filtered.length === 0 && <li className={styles.empty}>ไม่พบคำสั่ง</li>}
          {filtered.map((action) => (
            <li key={action.id}>
              <button type="button" className={styles.item} onClick={() => select(action)}>
                <span>{action.label}</span>
                {action.hint && <span className={styles.hint}>{action.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default CommandPalette;
