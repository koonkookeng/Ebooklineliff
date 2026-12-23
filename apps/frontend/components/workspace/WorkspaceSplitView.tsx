// SSOT Phase 156 §6.2 (Task 3) — multi-pane workspace container
// Canonical: apps/frontend/components/workspace/WorkspaceSplitView.tsx
// Presentational: the caller decides the layout from useWorkspace().
import React from 'react';
import type { WorkspaceLayout } from '../../platform/domain/workspace-layout';
import styles from './workspace.module.css';

export function WorkspaceSplitView({
  layout,
  children,
}: {
  layout: WorkspaceLayout;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.split} data-layout={layout}>
      {React.Children.map(children, (child) => child && <section className={styles.pane}>{child}</section>)}
    </div>
  );
}

export default WorkspaceSplitView;
