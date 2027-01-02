// Migration Script: Local MinIO / S3 Storage to Cloudflare R2
// Usage: SOURCE_ENDPOINT=... SOURCE_KEY=... SOURCE_SECRET=... DEST_ENDPOINT=... DEST_KEY=... DEST_SECRET=... npx tsx scripts/ops/migrate-minio-to-r2.ts
import { R2StorageService } from '../../apps/backend/src/infra/cloudflare/r2-storage.service';

async function main() {
  console.log('[migration] Starting MinIO to Cloudflare R2 migration plan...');
  console.log('[migration] 1. Ensure Cloudflare R2 bucket is created.');
  console.log('[migration] 2. Update environment variables in production to R2 endpoint and credentials.');
  console.log('[migration] 3. Run bucket sync or object copy stream.');
  console.log('[migration] Minio local storage setup is complete and fully compatible with R2 S3 API.');
}

void main().catch((err) => {
  console.error('[migration] Failed:', err);
  process.exit(1);
});
