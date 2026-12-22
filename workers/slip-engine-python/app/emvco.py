"""EMVCo QR (Thai PromptPay mini-QR) TLV parsing and CRC-16 validation."""
from __future__ import annotations


def crc16_ccitt_false(data: bytes) -> int:
    """CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) used by EMVCo tag 63."""
    crc = 0xFFFF
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) & 0xFFFF if crc & 0x8000 else (crc << 1) & 0xFFFF
    return crc


def parse_tlv(payload: str) -> list[tuple[str, str]] | None:
    """Parse `TTLLVV...` fields; returns None when the structure is malformed."""
    fields: list[tuple[str, str]] = []
    index = 0
    while index < len(payload):
        if index + 4 > len(payload):
            return None
        tag = payload[index : index + 2]
        raw_length = payload[index + 2 : index + 4]
        if not (tag.isdigit() and raw_length.isdigit()):
            return None
        length = int(raw_length)
        start = index + 4
        end = start + length
        if end > len(payload):
            return None
        fields.append((tag, payload[start:end]))
        index = end
    return fields


def validate_payload(payload: str) -> dict:
    """Validate TLV structure + tag 63 CRC.

    Returns `{"valid": bool, "reason": str, "tags": dict[str, str]}`.
    """
    if not payload or not payload.isascii():
        return {"valid": False, "reason": "NON_ASCII_PAYLOAD", "tags": {}}

    fields = parse_tlv(payload)
    if fields is None:
        return {"valid": False, "reason": "MALFORMED_TLV", "tags": {}}

    tags = {tag: value for tag, value in fields}
    crc_value = tags.get("63")
    if crc_value is None:
        return {"valid": False, "reason": "MISSING_CRC", "tags": tags}
    if len(crc_value) != 4:
        return {"valid": False, "reason": "BAD_CRC_LENGTH", "tags": tags}

    index = payload.rfind("6304")
    if index < 0:
        return {"valid": False, "reason": "MISSING_CRC", "tags": tags}

    expected = int(crc_value, 16)
    actual = crc16_ccitt_false(payload[: index + 4].encode("ascii"))
    if expected != actual:
        return {"valid": False, "reason": "CRC_MISMATCH", "tags": tags}

    return {"valid": True, "reason": "OK", "tags": tags}


def amount_from_tags(tags: dict[str, str]) -> str | None:
    """PromptPay amount lives in tag 54."""
    return tags.get("54")


def promptpay_account_from_tags(tags: dict[str, str]) -> str | None:
    """Merchant account subtag (mobile / tax id / e-wallet) under tag 29/30."""
    merchant = tags.get("29") or tags.get("30")
    if not merchant:
        return None
    fields = parse_tlv(merchant)
    if fields is None:
        return None
    by_tag = {tag: value for tag, value in fields}
    return by_tag.get("01") or by_tag.get("02") or by_tag.get("03")
