// SSOT Phase 148 §11.14 item 2 (R2 part) — R2 signed URL drill on S3-compatible infra
// Canonical: scripts/ops/r2-signed-url-drill.ts
// - Exercises the real R2StorageService SigV4 transport (the same code used
//   for reader chunks, HLS segments, exports and WORM audit batches) against
//   an S3-compatible server (adobe/s3mock locally), not a mock of our own code:
//   1) signed PUT-buffer -> signed GET-text round-trip,
//   2) presigned GET URL -> fetch -> same bytes,
//   3) presigned PUT URL -> fetch -> readable by the signed GET.
// - Secrets via env only. LINE Login and EasySlip are NOT covered here: they
//   need real sandbox credentials (documented gap).
import { R2StorageService } from '../../apps/backend/src/infra/cloudflare/r2-storage.service';

const KEY_TEXT = 'drill/hello.txt';
const KEY_UPLOAD = 'drill/presigned-put.txt';
const CONTENT = 'R2 drill payload';

async function main(): Promise<void> {
  const endpoint = process.env.R2_ENDPOINT ?? '';
  if (!endpoint) throw new Error('R2_ENDPOINT is required (S3-compatible endpoint)');
  if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
    throw new Error('R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required');
  }
  const started = Date.now();
  const vault = new R2StorageService();

  // 1. Signed PUT -> signed GET round-trip.
  const { eTag } = await vault.putObjectBuffer(KEY_TEXT, Buffer.from(CONTENT, 'utf8'), 'text/plain');
  if (!eTag) throw new Error('signed PUT returned no ETag');
  const readBack = await vault.getObjectText(KEY_TEXT);
  if (readBack !== CONTENT) throw new Error(`signed GET mismatch: ${readBack}`);
  console.log(`[r2-drill] signed PUT/GET ok (etag=${eTag.slice(0, 10)}...)`);

  // 2. Presigned GET is a working short-lived bearer URL.
  const getUrl = vault.presignedGetUrl(KEY_TEXT, 60, 'text/plain');
  const getRes = await fetch(getUrl);
  if (!getRes.ok) throw new Error(`presigned GET failed: ${getRes.status}`);
  if ((await getRes.text()) !== CONTENT) throw new Error('presigned GET body mismatch');
  console.log('[r2-drill] presigned GET ok (60s bearer)');

  // 3. Presigned PUT (creator direct upload) then read through the signed GET.
  const putUrl = vault.presignedPutUrl(KEY_UPLOAD, 'text/plain', 60);
  const putRes = await fetch(putUrl, { method: 'PUT', body: 'creator-upload', headers: { 'content-type': 'text/plain' } });
  if (!putRes.ok) throw new Error(`presigned PUT failed: ${putRes.status}`);
  const uploaded = await vault.getObjectText(KEY_UPLOAD);
  if (uploaded !== 'creator-upload') throw new Error(`presigned PUT body mismatch: ${uploaded}`);
  console.log('[r2-drill] presigned PUT ok (direct upload readable)');

  console.log(`[r2-drill] PASS elapsedMs=${Date.now() - started}`);
  console.log('[r2-drill] NOTE: LINE Login + EasySlip sandbox are not covered (need real credentials).');
}

void main().catch((err: unknown) => {
  console.error('[r2-drill] FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
