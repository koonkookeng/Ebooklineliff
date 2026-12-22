"""Thai slip OCR: Tesseract adapter + pure text parsing.

The heavy OCR call is optional (pytesseract + tesseract with `tha` traineddata).
Everything that turns OCR text into structured evidence is pure and unit-tested
without Tesseract installed.
"""
from __future__ import annotations

import io
import os
import re
import shutil

from .amount import normalize_thai_amount
from .matcher import normalize_bank_code

_DATE_WITH_TIME = re.compile(
    r"(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})(?:[\s,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?"
)
_AMOUNT_NEAR_LABEL = re.compile(
    r"(?:จำนวนเงิน|ยอดเงิน|ยอดชำระ|โอนเงิน|amount)\D{0,20}((?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?)",
    re.IGNORECASE,
)
_AMOUNT_WITH_BAHT = re.compile(r"((?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?)\s*บาท")
_TRANS_REF = re.compile(r"(?:รหัสอ้างอิง|เลขที่รายการ|trans(?:action)?\s*(?:ref|id))[\s:：\-]{0,12}([A-Za-z0-9]{6,})", re.IGNORECASE)
_ACCOUNT_LINE = re.compile(r"(?:บัญชี|account|พร้อมเพย์|promptpay)", re.IGNORECASE)
_ACCOUNT_VALUE = re.compile(r"[xX*\d][xX*\d\-\s]{4,}[xX*\d]")
_ACCOUNT_NAME = re.compile(r"(?:ชื่อบัญชี|account\s*name)\s*[:：]?\s*(.+)", re.IGNORECASE)

_SLIP_MARKERS = ("โอนเงินสำเร็จ", "โอนเงินเรียบร้อย", "รหัสอ้างอิง", "จำนวนเงิน", "วันที่", "บาท")


def _normalize_year(year: int) -> int:
    if year > 2400:  # Buddhist era
        return year - 543
    if year < 100:  # 2-digit: treat as Buddhist era first (66 -> 2023)
        return (2500 + year) - 543
    return year


def normalize_thai_date(text: str | None) -> str | None:
    """Extract the first date and return ISO local time (`YYYY-MM-DDTHH:mm:ss`)."""
    if not text:
        return None
    match = _DATE_WITH_TIME.search(text)
    if not match:
        return None
    day, month, raw_year, hour, minute, second = match.groups()
    year = _normalize_year(int(raw_year))
    day_i, month_i = int(day), int(month)
    if not (1 <= day_i <= 31 and 1 <= month_i <= 12 and 1900 <= year <= 2200):
        return None
    hh = int(hour) if hour else 0
    mm = int(minute) if minute else 0
    ss = int(second) if second else 0
    if not (0 <= hh <= 23 and 0 <= mm <= 59 and 0 <= ss <= 59):
        hh = mm = ss = 0
    return f"{year:04d}-{month_i:02d}-{day_i:02d}T{hh:02d}:{mm:02d}:{ss:02d}"


def extract_amount_text(text: str) -> str | None:
    match = _AMOUNT_NEAR_LABEL.search(text) or _AMOUNT_WITH_BAHT.search(text)
    return match.group(1) if match else None


def extract_account_number(text: str) -> str | None:
    for line in text.splitlines():
        if not _ACCOUNT_LINE.search(line):
            continue
        match = _ACCOUNT_VALUE.search(line)
        if match:
            return match.group(0).strip()
    return None


def parse_thai_slip_text(text: str) -> dict:
    """Pure OCR-text -> `OcrEvidence` fields (no OCR engine needed)."""
    clean = text or ""
    amount_text = extract_amount_text(clean)
    timestamp = normalize_thai_date(clean)
    trans_match = _TRANS_REF.search(clean)
    name_match = _ACCOUNT_NAME.search(clean)

    bank_code = None
    for line in clean.splitlines():
        code = normalize_bank_code(line)
        if code and code in {"KBANK", "SCB", "BBL", "KTB", "TTB", "BAY", "GSB", "BAAC", "PROMPTPAY"}:
            bank_code = code
            break

    markers = sum(1 for marker in _SLIP_MARKERS if marker in clean)
    return {
        "text": clean or None,
        "amount_text": amount_text,
        "timestamp": timestamp,
        "trans_ref": trans_match.group(1) if trans_match else None,
        "bank_code": bank_code,
        "account_number": extract_account_number(clean),
        "account_name": name_match.group(1).strip() if name_match else None,
        # Heuristics: a slip layout has an amount plus a date line.
        "baseline_aligned": bool(amount_text and timestamp),
        "layout_matched": markers >= 2 and bool(amount_text),
    }


def ocr_available() -> bool:
    try:
        import pytesseract  # noqa: F401
        from PIL import Image  # noqa: F401
    except Exception:
        return False
    return shutil.which("tesseract") is not None


def tesseract_ocr_provider(data: bytes) -> dict | None:
    """Optional OCR provider; returns None when Tesseract is unavailable."""
    if not ocr_available():
        return None
    try:
        import pytesseract
        from PIL import Image
    except Exception:
        return None
    try:
        image = Image.open(io.BytesIO(data))
        # Slips are small phone screenshots: upscale thin text to ~1000px for
        # Tesseract, but never exceed 1600px (RAM/latency guard).
        if image.width < 1000:
            ratio = 1000 / image.width
            image = image.resize((1000, max(1, int(image.height * ratio))))
        elif image.width > 1600:
            ratio = 1600 / image.width
            image = image.resize((1600, max(1, int(image.height * ratio))))
        language = os.environ.get("SLIP_OCR_LANG", "tha+eng")
        config = f"--psm {os.environ.get('SLIP_OCR_PSM', '6')}"
        try:
            text = pytesseract.image_to_string(image, lang=language, config=config)
        except Exception:
            text = pytesseract.image_to_string(image, lang="eng", config=config)
    except Exception:
        return None
    return parse_thai_slip_text(text)


def default_ocr_provider():
    """Provider for the server: Tesseract when installed, otherwise None."""
    return tesseract_ocr_provider if ocr_available() else None
