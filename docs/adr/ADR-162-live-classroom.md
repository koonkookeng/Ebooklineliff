# ADR-162 — Live Classroom Player Resilience

- Status: Accepted
- Phase: PHASE-162-LIV
- Date: 2026-12-23
- Extends: ADR-099 (live player), ADR-125 (multi-region edge)

## Context
The live player was a static `<video>` element: it attached the signed URL once
and had no reconnect, no state machine and no retry. A dropped stream left a
black frame with a spinner forever. The entitlement gatekeeper and live-to-VOD
pipeline were already implemented server-side.

## Decision
- **Explicit player state machine:** `CONNECTING → PLAYING → RECONNECTING →
  ERROR`, driven by `playing`, `waiting`, `error` and `ended` events.
- **Bounded exponential backoff:** up to 3 attempts at 1s/2s/4s (cap 8s), then
  `ERROR` with a manual "ลองเชื่อมต่อใหม่" button that resets the counter.
- **No vendor player SDK:** the native `<video>` element keeps the LIFF RAM
  budget; HLS/IVS ABR is delegated to the platform player.
- **No stream key on the client:** ingest keys stay in the creator studio /
  backend; the viewer only receives a short-lived playback token.
- **Instructor runbook** (`docs/live-obs-runbook.md`) documents OBS/RTMP setup,
  key rotation and incident hygiene.

## Consequences
- A network blip recovers automatically; a permanent failure is visible and
  actionable instead of an infinite spinner.
- The watermark overlay keeps drifting on a GPU-composited transform and is
  torn down on unmount.
- Key rotation during a live session disconnects viewers by design; the runbook
  explains when it is allowed.

## Alternatives considered
- **Adding the IVS WASM player:** rejected (bundle/RAM cost on LIFF).
- **Infinite auto-retry:** rejected (battery and hidden failures); bounded
  retries with a manual escape hatch is better.
- **Client-side stream key handling:** rejected (secret in the browser).
