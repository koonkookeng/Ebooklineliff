# R2 Signed URL Drill Report (2026-12-22)

> Phase 148 §11.14 item 2 (R2 part). Real S3-compatible server in Docker
> (`adobe/s3mock`), exercising the **real** `R2StorageService` SigV4 transport
> used for reader chunks, HLS segments, exports and WORM audit batches.

## Procedure (`scripts/ops/r2-signed-url-drill.ts`)

1. Signed `putObjectBuffer` → signed `getObjectText` round-trip.
2. `presignedGetUrl` (60 s bearer) → `fetch` → same bytes.
3. `presignedPutUrl` (creator direct upload) → `fetch PUT` → readable via signed GET.

## Result

```
[r2-drill] signed PUT/GET ok (etag="dc904a7b2...)
[r2-drill] presigned GET ok (60s bearer)
[r2-drill] presigned PUT ok (direct upload readable)
[r2-drill] PASS elapsedMs=157
[r2-drill] NOTE: LINE Login + EasySlip sandbox are not covered (need real credentials).
```

## Real bug found and fixed

The first run failed at the presigned GET (`fetch failed`): both presigned
URL builders hardcoded `https://${host}` even when `R2_ENDPOINT` is `http://`
(local S3 mocks, MinIO, some private endpoints). Fixed with `presignHost()`
which derives scheme + host from the endpoint URL. Production R2 stays HTTPS
because the endpoint is HTTPS; local/dev endpoints now work.

## Not covered (honest gaps)

- **LINE Login / LIFF over real HTTPS** and the **EasySlip sandbox** need real
  channel credentials and public HTTPS callbacks; they cannot be drilled with
  local fakes without weakening the point of the test.
- CORS rules on the real R2 bucket were not exercised (s3mock does not enforce
  the bucket CORS policy); `R2_CORS_RULES` is contract-tested separately.
