// SSOT Phase 156 §6.2/§2.3 (Task 5) — print action gated by capability
// Canonical: apps/frontend/components/workspace/PrintAction.tsx
// - Renders nothing in LINE (canPrint=false); the Web manager decides where
//   to place the button. Printing must respect whatever the page already
//   masked for the current permission set.
'use client';

import React from 'react';
import { useCapability } from '../../platform/application/use-capability';

export function PrintAction({
  label = 'พิมพ์',
  className,
}: {
  label?: string;
  className?: string;
}) {
  const canPrint = useCapability('canPrint');
  if (canPrint !== true) return null;
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      {label}
    </button>
  );
}

export default PrintAction;
