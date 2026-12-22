// SSOT Phase 003 §8.1 — AES-256-GCM PII encryption (canonical 085 envelope)
// Uses the single KYC key resolver + base64(iv):base64(tag):base64(ct)
// envelope so rows written by either writer are decryptable by the admin /
// risk readers (no dual-cipher drift, no JWT_SECRET key coupling).
import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { resolveKycKey } from '../../../kyc/services/kyc-encryption.service';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

@Injectable()
export class CryptoService {
  encrypt(plaintext: string): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, resolveKycKey(), iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  decrypt(envelope: string): string {
    const [ivB64, tagB64, ctB64] = envelope.split(':');
    if (!ivB64 || !tagB64 || !ctB64) throw new Error('Malformed KYC envelope');
    const decipher = createDecipheriv(ALGORITHM, resolveKycKey(), Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8');
  }
}
