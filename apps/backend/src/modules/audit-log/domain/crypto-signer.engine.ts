// SSOT Phase 118 Task 3 §5.2 — HMAC-SHA256 crypto signer (timing-safe)
// Canonical: apps/backend/src/modules/audit-log/domain/crypto-signer.engine.ts
// (legacy src/backend/modules/audit-log/domain/crypto-signer.engine.ts)
// - Thin domain facade over the SSOT contract primitives (signAuditHash /
//   verifyAuditSignature): same bytes, single implementation.
// - Secret resolution: explicit ctor arg wins, else AUDIT_HMAC_SECRET env,
//   else the documented test/dev-only fallback hash; production fails closed.
// - Zero new deps (node:crypto via contract).
import { Injectable, Optional } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { signAuditHash, verifyAuditSignature } from '@repo/shared';

export function resolveAuditSecret(explicit?: string): string {
  const raw = (explicit ?? process.env['AUDIT_HMAC_SECRET'] ?? '').trim();
  if (raw) return raw;
  // No explicit/env secret: the deterministic hash of the documented public
  // literal is ONLY a local test/dev convenience. Production must never run
  // with a publicly-known HMAC key (forged signatures = broken audit chain).
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('Audit HMAC secret must be set via AUDIT_HMAC_SECRET in production');
  }
  return createHash('sha256').update('secret-key-144-xz/audit-fallback', 'utf8').digest('hex');
}

@Injectable()
export class CryptoSignerEngine {
  private readonly secret: string;

  constructor(@Optional() secret?: string) {
    this.secret = resolveAuditSecret(secret);
    if (!this.secret) throw new Error('Audit HMAC secret must not be empty');
  }

  sign(currentHash: string): string {
    return signAuditHash(currentHash, this.secret);
  }

  verify(currentHash: string, signature: string): boolean {
    return verifyAuditSignature(currentHash, signature, this.secret);
  }
}
