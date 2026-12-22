# Slip engine worker (Python)

Self-hosted Layer-2 engine for Phase 153. The NestJS backend talks to it via
`HttpSlipVisionAdapter` when `SLIP_INTERNAL_ENGINE_URL` is set.

## Contract

`POST /extract` with `{"imageUrl": "https://..."}` (or a `data:` URL) returns the
`VisionExtraction` shape owned by
`apps/backend/src/modules/payment/approval/internal-slip-engine.service.ts`:

`qrPayload, ocrText, ocrAmountText, ocrTimestamp, transRef, imagePhash,
metadataSoftware, elaAnomalyScore, bankCode, accountNumber, accountName,
baselineAligned, layoutMatched, width, height`

Missing evidence degrades to `null` / `false` / `0` instead of failing the request.

`GET /health` reports which optional capabilities are installed.

## Run

```bash
# local (stdlib only)
python3 -m app.server --host 0.0.0.0 --port 8000

# tests
python3 -m unittest discover -s tests -v

# docker
docker build -t ebook-slip-engine .
docker run --rm -p 8000:8000 ebook-slip-engine

# or as the compose service (repo root)
docker compose up -d slip-engine
```

Then point the backend at it:

```dotenv
SLIP_INTERNAL_ENGINE_URL="http://localhost:8000"
```

## Dependencies

* Required: Python 3.11+ (standard library only for the API).
* Optional extras in `requirements.txt`: Pillow (EXIF, pHash, ELA) and pyzbar
  (QR decode, needs `libzbar0`). The Dockerfile installs both.
* Thai OCR: Tesseract (`tesseract-ocr-tha` + pytesseract) is wired as the default
  provider when installed. `SLIP_OCR_LANG` (default `tha+eng`) and `SLIP_OCR_PSM`
  (default `6`) tune it; `SlipEngine(ocr_provider=...)` also accepts PaddleOCR or
  a custom engine.

## Security

* No credentials are baked into the image; secrets stay in the backend.
* The worker only fetches the image URL it is given, with a 10MB cap and timeout.
* Runs as a non-root user (`uid 10001`) with a healthcheck.
