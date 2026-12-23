// SSOT Phase 156 §6.1/§2.3 — workspace pane policy (pure)
// Canonical: apps/frontend/platform/domain/workspace-layout.ts
// - Width + multi-pane capability decide how many panes may render.
// - BDD: two panes from 1280px, one pane below, never more than 3.
// - No window/document access: callers pass the measured width.
export type WorkspaceLayout = 'SINGLE' | 'DUAL' | 'TRIPLE';

export const WORKSPACE_DUAL_MIN_WIDTH = 1280;
export const WORKSPACE_TRIPLE_MIN_WIDTH = 1600;

export function maxWorkspacePanes(width: number, canUseMultiPane: boolean): 1 | 2 | 3 {
  if (!canUseMultiPane || width < WORKSPACE_DUAL_MIN_WIDTH) return 1;
  if (width < WORKSPACE_TRIPLE_MIN_WIDTH) return 2;
  return 3;
}

export function resolveWorkspaceLayout(width: number, canUseMultiPane: boolean): WorkspaceLayout {
  const panes = maxWorkspacePanes(width, canUseMultiPane);
  return panes === 3 ? 'TRIPLE' : panes === 2 ? 'DUAL' : 'SINGLE';
}
