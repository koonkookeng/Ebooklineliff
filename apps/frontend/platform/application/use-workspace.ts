// SSOT Phase 156 §6.1/§3.2 rule 3 — workspace pane state (client only)
// Canonical: apps/frontend/platform/application/use-workspace.ts
// - Pane layout is UI state: never persisted to the database (§4).
// - The pane limit comes from the pure policy in domain/workspace-layout.ts and
//   the canUseMultiPane capability, so no component checks the user agent.
// - Pane list and active pane live in one state object so every transition
//   (open/close/limit shrink) is atomic: activePaneId can never point at a pane
//   that is not in the list.
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { WorkspacePane } from '@repo/shared';
import { useCapability } from './use-capability';
import { maxWorkspacePanes } from '../domain/workspace-layout';

function useViewportWidth(): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

interface WorkspaceState {
  panes: WorkspacePane[];
  activePaneId: string | null;
}

export interface UseWorkspaceResult {
  panes: WorkspacePane[];
  activePaneId: string | null;
  paneLimit: 1 | 2 | 3;
  openPane: (pane: WorkspacePane) => void;
  closePane: (id: string) => void;
  activatePane: (id: string) => void;
  reset: () => void;
}

export function useWorkspace(initial: WorkspacePane[] = []): UseWorkspaceResult {
  const canUseMultiPane = useCapability('canUseMultiPane');
  const width = useViewportWidth();
  const paneLimit = maxWorkspacePanes(width, canUseMultiPane === true);

  const [state, setState] = useState<WorkspaceState>(() => ({
    panes: initial.slice(0, paneLimit),
    activePaneId: initial[0]?.id ?? null,
  }));

  // Shrinking the viewport closes panes beyond the new limit (pinned panes are
  // kept first) and re-targets the active pane when it was closed.
  useEffect(() => {
    setState((prev) => {
      if (prev.panes.length <= paneLimit) return prev;
      const kept = [...prev.panes].sort((a, b) => Number(b.pinned) - Number(a.pinned)).slice(0, paneLimit);
      const activePaneId = kept.some((pane) => pane.id === prev.activePaneId)
        ? prev.activePaneId
        : (kept[0]?.id ?? null);
      return { panes: kept, activePaneId };
    });
  }, [paneLimit]);

  const openPane = useCallback(
    (pane: WorkspacePane) => {
      setState((prev) => {
        // Self-healing rule §10.3: a duplicate route activates the existing pane.
        const existing = prev.panes.find((item) => item.route === pane.route);
        if (existing) return { ...prev, activePaneId: existing.id };
        if (prev.panes.length >= paneLimit) {
          const index = prev.panes.findIndex((item) => !item.pinned);
          if (index === -1) return prev;
          const panes = [...prev.panes];
          panes[index] = pane;
          return { panes, activePaneId: pane.id };
        }
        return { panes: [...prev.panes, pane], activePaneId: pane.id };
      });
    },
    [paneLimit],
  );

  const closePane = useCallback((id: string) => {
    setState((prev) => {
      const panes = prev.panes.filter((pane) => pane.id !== id);
      return {
        panes,
        activePaneId: prev.activePaneId === id ? (panes[0]?.id ?? null) : prev.activePaneId,
      };
    });
  }, []);

  const activatePane = useCallback((id: string) => {
    setState((prev) => (prev.panes.some((pane) => pane.id === id) ? { ...prev, activePaneId: id } : prev));
  }, []);

  const reset = useCallback(() => setState({ panes: [], activePaneId: null }), []);

  return useMemo(
    () => ({
      panes: state.panes,
      activePaneId: state.activePaneId,
      paneLimit,
      openPane,
      closePane,
      activatePane,
      reset,
    }),
    [state, paneLimit, openPane, closePane, activatePane, reset],
  );
}

export default useWorkspace;
