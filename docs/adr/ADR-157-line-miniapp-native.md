# ADR-157 — LINE Mini App Native Integration

- Status: Accepted
- Phase: PHASE-157-LMA
- Date: 2026-12-23
- Extends: ADR-141 (dual-shell), ADR-129 (LINE/PDPA)

## Context
The LIFF shell already short-circuits `liff.init()` outside LINE and gates
keep-alive by capability. What was missing was a complete native surface:
share / image / scan / close helpers, a safe-area provider that does not flash a
full skeleton, and a typed contract for transactional Service Messages.

## Decision
- **Single SDK site.** `lib/liff/liff-sdk.ts` keeps the only dynamic
  `import('@line/liff')`. It adds guarded helpers (`shareMessages`,
  `chooseImageFromDevice`, `scanCodeFromCamera`, `closeLineWindow`) that return a
  neutral value when an optional API is unavailable.
- **Capability-gated adapter.** `platform/infrastructure/liff-adapter.ts` exposes
  `shareViaLine`, `pickImageViaLine`, `scanCodeViaLine`,
  `closeLineWindowIfSupported`, each checking the corresponding capability flag
  before touching the SDK. Callers fall back to the Web adapter.
- **Safe area without flash.** `SafeAreaProvider` renders children immediately
  with the default context while probing, instead of a one-frame skeleton. It is
  mounted inside the LIFF shell only.
- **Service Messages are server-composed.** The Phase 024
  `ServiceMessageDispatchPayloadSchema` carries the message type, template
  parameters and an optional idempotency key; the client never builds Flex JSON.
  Delivery stays zero-broadcast-cost (`ServiceMessageDeliveryStatusSchema`).
- **Keep-alive remains capability-gated** (`needsKeepAlive`), so the Web shell
  never mounts the vault.

## Consequences
- LINE users get native share/picker/scan with a guaranteed fallback.
- The Web bundle still never imports the LINE SDK.
- Service-message delivery can be retried safely by idempotency key (queue,
  circuit breaker) without duplicating a receipt.
- Persisting delivery logs would be a later migration; Redis/outbox covers the
  retry window.

## Alternatives considered
- **Calling `@line/liff` directly from feature hooks:** rejected (scattered SDK
  usage, no capability gate, hard to test).
- **Client-built Flex JSON:** rejected (tampering, duplicated templates, PII
  leaves the server).
- **Skeleton while detecting safe area:** rejected (visible flash and layout
  shift on every LIFF open).
