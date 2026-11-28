// SSOT Phase 004 Task 004.7 path — canonical guard moved to the Phase 129
// single-source implementation. The old local HMAC re-implementation verified
// JSON.stringify(parsedBody), which diverges from LINE's raw delivery bytes
// (key order / whitespace) and rejected valid webhooks; it also duplicated the
// signature engine. Alias keeps the legacy import path valid with one engine.
export {
  LineSignatureGuard,
  LineSignatureGuardGuard,
  extractRawBody,
  type LineAuditPort,
} from '../../../modules/security/guards/line-signature.guard';
