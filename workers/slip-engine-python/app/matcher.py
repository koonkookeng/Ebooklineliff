"""Bank-code normalization and masked account/name matching (AR-01)."""
from __future__ import annotations

import re

_BANK_ALIASES: dict[str, str] = {
    "kbank": "KBANK", "kasikorn": "KBANK", "กสิกร": "KBANK", "กสิกรไทย": "KBANK",
    "scb": "SCB", "ไทยพาณิชย์": "SCB", "siam commercial": "SCB",
    "bbl": "BBL", "bangkok bank": "BBL", "กรุงเทพ": "BBL",
    "ktb": "KTB", "krungthai": "KTB", "กรุงไทย": "KTB",
    "ttb": "TTB", "tmb": "TTB", "thanachart": "TTB", "ทหารไทย": "TTB",
    "bay": "BAY", "krungsri": "BAY", "กรุงศรี": "BAY",
    "promptpay": "PROMPTPAY", "พร้อมเพย์": "PROMPTPAY",
    "gsb": "GSB", "ออมสิน": "GSB",
    "baac": "BAAC", "ธ.ก.ส.": "BAAC",
}


def normalize_bank_code(raw: str | None) -> str | None:
    if not raw:
        return None
    value = raw.strip()
    key = value.lower()
    if key in _BANK_ALIASES:
        return _BANK_ALIASES[key]
    for alias, code in _BANK_ALIASES.items():
        if alias in key:
            return code
    compact = re.sub(r"[^A-Za-z]", "", value).upper()
    return compact or None


def digits_only(value: str | None) -> str:
    return re.sub(r"\D", "", value or "")


def mask_account_number(account_number: str | None) -> str:
    digits = digits_only(account_number)
    if not digits:
        return ""
    last4 = digits[-4:]
    return "*" * max(0, len(digits) - 4) + last4


def masked_name_matches(pattern: str, candidate: str) -> bool:
    """Treat `*`, `x` and `X` as wildcards, everything else literally."""
    if not pattern or not candidate:
        return False
    parts: list[str] = []
    for char in pattern.strip():
        if char in "*xX":
            parts.append(".*")
        else:
            parts.append(re.escape(char))
    regex = re.compile("^" + "".join(parts) + "$", re.IGNORECASE | re.DOTALL)
    return bool(regex.search(candidate.strip()))
