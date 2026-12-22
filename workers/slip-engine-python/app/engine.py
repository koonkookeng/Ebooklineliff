"""Extraction engine: turns an image into the backend `VisionExtraction` shape.

The contract is owned by the NestJS adapter
(`apps/backend/src/modules/payment/approval/internal-slip-engine.service.ts`):
every key below must always be present with a stable JSON type, even when the
optional CV/OCR extras are not installed. Missing evidence degrades to
null/false/0 instead of failing the request.
"""
from __future__ import annotations

import base64
import io
import urllib.request
from dataclasses import dataclass
from typing import Callable

from .amount import normalize_thai_amount
from .emath import average_hash  # local helper (kept tiny, no numpy)
from .emvco import amount_from_tags, promptpay_account_from_tags, validate_payload

MAX_IMAGE_BYTES = 10 * 1024 * 1024

THAI_SLIP_KEYWORDS = (
    "โอนเงินสำเร็จ",
    "โอนเงินเรียบร้อย",
    "รหัสอ้างอิง",
    "จำนวนเงิน",
    "วันที่",
    "บาท",
)


def thai_slip_keyword_hits(text: str | None) -> int:
    if not text:
        return 0
    return sum(1 for keyword in THAI_SLIP_KEYWORDS if keyword in text)


def is_thai_slip_text(text: str | None) -> bool:
    return thai_slip_keyword_hits(text) >= 2 and bool(text and "บาท" in text)


def image_size(data: bytes) -> tuple[int, int]:
    """PNG/JPEG dimensions without third-party libraries."""
    if data.startswith(b"\x89PNG\r\n\x1a\n") and len(data) >= 24:
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    if data.startswith(b"\xff\xd8"):
        index = 2
        while index + 9 < len(data):
            if data[index] != 0xFF:
                index += 1
                continue
            marker = data[index + 1]
            if marker in (0xD8, 0xD9):
                index += 2
                continue
            segment_length = int.from_bytes(data[index + 2 : index + 4], "big")
            if marker in {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}:
                height = int.from_bytes(data[index + 5 : index + 7], "big")
                width = int.from_bytes(data[index + 7 : index + 9], "big")
                return width, height
            index += 2 + segment_length
    return 0, 0


def _default_qr_decoder(data: bytes) -> str | None:
    try:  # optional extra: pyzbar + Pillow
        from PIL import Image
        from pyzbar.pyzbar import decode
    except Exception:
        return None
    try:
        results = decode(Image.open(io.BytesIO(data)))
    except Exception:
        return None
    for result in results:
        if result.type == "QRCODE" and result.data:
            return result.data.decode("utf-8", "replace")
    return None


def _metadata_software(data: bytes) -> str | None:
    try:
        from PIL import Image
    except Exception:
        return None
    try:
        exif = Image.open(io.BytesIO(data)).getexif()
        value = exif.get(0x0131)  # Software
        return str(value) if value else None
    except Exception:
        return None


def _forensic_scores(data: bytes) -> tuple[str | None, float]:
    """Best-effort pHash + ELA anomaly using Pillow when installed."""
    try:
        from PIL import Image, ImageChops
    except Exception:
        return None, 0.0
    try:
        image = Image.open(io.BytesIO(data)).convert("RGB")
        phash = average_hash(image)
        resaved = io.BytesIO()
        image.save(resaved, "JPEG", quality=90)
        diff = ImageChops.difference(image, Image.open(resaved).convert("RGB"))
        diff_bytes = diff.tobytes()
        total = sum(diff_bytes)
        pixels = max(1, len(diff_bytes))
        score = min(1.0, (total / pixels) / 32.0)
        return phash, round(score, 4)
    except Exception:
        return None, 0.0


@dataclass(frozen=True)
class OcrEvidence:
    text: str | None = None
    amount_text: str | None = None
    timestamp: str | None = None
    trans_ref: str | None = None
    bank_code: str | None = None
    account_number: str | None = None
    account_name: str | None = None
    baseline_aligned: bool = False
    layout_matched: bool = False


OcrProvider = Callable[[bytes], OcrEvidence | dict | None]
QrDecoder = Callable[[bytes], str | None]


class SlipEngine:
    def __init__(
        self,
        qr_decoder: QrDecoder | None = None,
        ocr_provider: OcrProvider | None = None,
        fetcher: Callable[[str], bytes] | None = None,
    ) -> None:
        self.qr_decoder = qr_decoder or _default_qr_decoder
        self.ocr_provider = ocr_provider
        self.fetcher = fetcher or fetch_image

    def extract(self, image_url: str) -> dict:
        data = self.fetcher(image_url)
        return self.extract_from_bytes(data)

    def extract_from_bytes(self, data: bytes) -> dict:
        width, height = image_size(data)

        qr_payload = None
        try:
            qr_payload = self.qr_decoder(data)
        except Exception:
            qr_payload = None

        emv = validate_payload(qr_payload) if qr_payload else {"valid": False, "tags": {}}
        qr_amount = normalize_thai_amount(amount_from_tags(emv["tags"])) if emv["valid"] else None
        qr_account = promptpay_account_from_tags(emv["tags"]) if emv["valid"] else None

        ocr: OcrEvidence | None = None
        if self.ocr_provider:
            raw = self.ocr_provider(data)
            if isinstance(raw, OcrEvidence):
                ocr = raw
            elif isinstance(raw, dict):
                ocr = OcrEvidence(**{k: v for k, v in raw.items() if k in OcrEvidence.__dataclass_fields__})

        ocr_text = ocr.text if ocr else None
        ocr_amount = normalize_thai_amount(ocr.amount_text if ocr else None)
        thai_keywords = is_thai_slip_text(ocr_text)
        metadata_software = _metadata_software(data)
        phash, ela_score = _forensic_scores(data)

        return {
            "qrPayload": qr_payload,
            "ocrText": ocr_text,
            "ocrAmountText": ocr.amount_text if ocr else None,
            "ocrTimestamp": ocr.timestamp if ocr else None,
            "transRef": ocr.trans_ref if ocr else None,
            "imagePhash": phash,
            "metadataSoftware": metadata_software,
            "elaAnomalyScore": ela_score,
            "bankCode": (ocr.bank_code if ocr else None),
            "accountNumber": (ocr.account_number if ocr else None) or qr_account,
            "accountName": ocr.account_name if ocr else None,
            "baselineAligned": bool(ocr.baseline_aligned) if ocr else False,
            "layoutMatched": bool(ocr.layout_matched) if ocr else thai_keywords,
            "width": width,
            "height": height,
            # Extra (non-contract) hints used by logs/tests; the adapter ignores them.
            "qrValid": bool(emv["valid"]),
            "qrAmount": qr_amount,
            "ocrAmount": ocr_amount,
        }


def fetch_image(url: str, timeout: float = 5.0) -> bytes:
    """Fetch http(s) or decode a `data:` URL with a hard size cap."""
    if not url:
        raise ValueError("imageUrl is required")
    if url.startswith("data:"):
        _, _, payload = url.partition(",")
        raw = base64.b64decode(payload, validate=False)
    elif url.startswith(("http://", "https://")):
        request = urllib.request.Request(url, headers={"User-Agent": "slip-engine/1.0"})
        with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310 (caller-controlled URL)
            raw = response.read(MAX_IMAGE_BYTES + 1)
    else:
        raise ValueError("imageUrl must be http(s) or data:")
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValueError("image exceeds size limit")
    return raw
