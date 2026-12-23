# ADR-156 — Web Workspace (Dual-Shell, Capability-Driven)

- Status: Accepted
- Phase: PHASE-156-WEB
- Date: 2026-12-23
- Extends: ADR-141 (dual-shell frontend)

## Context
The frontend is one Next.js app with `(liff)`, `(web)`, `(admin)`, `(dashboard)`,
`(creator)` and `(studio)` route groups. Phase 141/155 split the presentation into
`LiffShell` and `WebShell`, but the Web side still lacked a desktop workspace:
no multi-pane policy, no shared shortcut/palette layer, and no single session view
for both shells.

## Decision
- **Capability-driven layout.** `platform/domain/workspace-layout.ts` maps viewport
  width + `canUseMultiPane` to 1/2/3 panes (2 panes from 1280px, 3 from 1600px).
  No component reads `navigator.userAgent`.
- **Client-only pane state.** `platform/application/use-workspace.ts` owns open /
  close / activate with a hard limit from the policy. It is never persisted to
  the database.
- **Web-only host.** `components/workspace/WorkspaceHost.tsx` mounts the command
  palette, shortcuts and help inside `WebShell`. In LINE every piece is inert
  because `canUseKeyboardShortcuts`/`canUseMultiPane` are false.
- **Print and file actions are gated.** `PrintAction` renders only when
  `canPrint`; the Web adapter (`web-adapter.ts`, ADR-141) handles share /
  clipboard / file input without touching LINE APIs.
- **One session model.** `SessionView` (domain) normalizes LIFF and Web sessions;
  `useSessionView` bridges the in-memory user through `useSyncExternalStore`.
- **One URL, one owner.** Route groups remain layout concerns; the contract test
  fails on duplicate page URLs.

## Consequences
- LINE users never pay for workspace code; Web users get desktop ergonomics.
- Shortcuts and the palette are discoverable (`?` help) and accessible
  (focus goes to the palette input, Esc closes).
- Pane state is intentionally ephemeral. Persisting layouts would require a
  later migration and a product decision.
- `@line/liff` stays out of the Web graph; the build manifest check in the phase
  contract confirms the LIFF SDK chunk is not an initial chunk of any page.

## Alternatives considered
- **A second Web frontend:** rejected (duplicates business logic, drifts contracts).
- **Persisting pane layout in the DB now:** rejected (schema change is out of scope;
  the phase forbids migrations).
- **Keyboard shortcuts on LIFF:** rejected (no keyboard, wastes RAM).
