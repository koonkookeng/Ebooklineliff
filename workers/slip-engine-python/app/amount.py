"""Thai/locale amount normalization shared by QR and OCR sources."""
from __future__ import annotations

import math
import re

_THAI_DIGITS = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")
_CURRENCY_WORDS = ("บาท", "THB", "thb", "฿")


def normalize_thai_amount(value: object) -> float | None:
    """`'๑,๒๕๐.๐๐ บาท'` -> 1250.0; returns None when no finite number exists."""
    if value is None:
        return None
    text = str(value).translate(_THAI_DIGITS)
    for word in _CURRENCY_WORDS:
        text = text.replace(word, "")
    text = text.replace(",", "").replace(" ", "")
    cleaned = re.sub(r"[^0-9.\-]", "", text)
    if not cleaned or cleaned in {"-", ".", "-."}:
        return None
    try:
        number = float(cleaned)
    except ValueError:
        return None
    if not math.isfinite(number):
        return None
    return round(number, 2)


def round_money(value: float) -> float:
    return round(value + 1e-9, 2)
