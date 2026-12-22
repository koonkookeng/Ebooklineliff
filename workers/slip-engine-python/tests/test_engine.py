"""Unit tests for the slip engine (stdlib only; no network, no OCR dependency)."""
from __future__ import annotations

import base64
import unittest

from app.amount import normalize_thai_amount
from app.emvco import crc16_ccitt_false, parse_tlv, validate_payload
from app.engine import SlipEngine, fetch_image, image_size, is_thai_slip_text
from app.matcher import mask_account_number, masked_name_matches, normalize_bank_code
from app.server import dispatch

# 1x1 PNG (IHDR carries width=1, height=1).
PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IScHAAK2AQU0pnWqAAAAAElFTkSuQmCC"
)


def build_payload(amount: str = "1250.00") -> str:
    body = (
        "00020101021229370016A00000067701011101130066812345678"
        f"5802TH530376454{len(amount):02d}{amount}"
    )
    partial = body + "6304"
    return partial + f"{crc16_ccitt_false(partial.encode('ascii')):04X}"


class EmvcoTests(unittest.TestCase):
    def test_tlv_parsing(self) -> None:
        self.assertEqual(parse_tlv("5802TH"), [("58", "TH")])
        self.assertIsNone(parse_tlv("5802T"))  # truncated value
        self.assertIsNone(parse_tlv("5X02TH"))  # non-numeric tag

    def test_valid_payload_and_crc(self) -> None:
        result = validate_payload(build_payload())
        self.assertTrue(result["valid"], result["reason"])
        self.assertEqual(result["tags"]["54"], "1250.00")
        self.assertEqual(result["tags"]["53"], "764")

    def test_tampered_payload_fails_crc(self) -> None:
        payload = build_payload()
        tampered = payload.replace("1250.00", "9999.00")
        result = validate_payload(tampered)
        self.assertFalse(result["valid"])
        self.assertEqual(result["reason"], "CRC_MISMATCH")

    def test_missing_crc(self) -> None:
        result = validate_payload("5802TH")
        self.assertFalse(result["valid"])
        self.assertEqual(result["reason"], "MISSING_CRC")

    def test_non_ascii_rejected(self) -> None:
        self.assertFalse(validate_payload("5802บาท")["valid"])


class AmountTests(unittest.TestCase):
    def test_thai_digits_and_currency(self) -> None:
        self.assertEqual(normalize_thai_amount("๑,๒๕๐.๐๐ บาท"), 1250.0)

    def test_commas_and_plain(self) -> None:
        self.assertEqual(normalize_thai_amount("1,250.50"), 1250.5)
        self.assertEqual(normalize_thai_amount(" 99 "), 99.0)

    def test_missing_values(self) -> None:
        for value in (None, "", "บาท", "-", "abc"):
            self.assertIsNone(normalize_thai_amount(value), value)

    def test_rounding(self) -> None:
        self.assertEqual(normalize_thai_amount("1.239"), 1.24)


class MatcherTests(unittest.TestCase):
    def test_masked_name_wildcards(self) -> None:
        self.assertTrue(masked_name_matches("นายสมชาย *", "นายสมชาย ใจดี"))
        self.assertTrue(masked_name_matches("xxx-x-x1234-x", "xxx-x-x1234-x"))
        self.assertFalse(masked_name_matches("นายสมชาย *", "นายสมหญิง ใจดี"))

    def test_bank_code_and_mask(self) -> None:
        self.assertEqual(normalize_bank_code("Kasikorn Bank"), "KBANK")
        self.assertEqual(normalize_bank_code("กรุงไทย"), "KTB")
        self.assertEqual(mask_account_number("123-4-56789-0"), "******7890")


def make_engine() -> SlipEngine:
    ocr = {
            "text": "โอนเงินสำเร็จ จำนวนเงิน 1,250.00 บาท วันที่ 22/12/2026",
            "amount_text": "1,250.00",
            "timestamp": "2026-12-22T10:00:00Z",
            "trans_ref": "TX123",
            "bank_code": "KBANK",
            "account_number": "xxx-x-x1234-x",
            "account_name": "นายสมชาย",
            "baseline_aligned": True,
            "layout_matched": True,
        }
    return SlipEngine(
        qr_decoder=lambda _data: build_payload(),
        ocr_provider=lambda _data: ocr,
        fetcher=lambda _url: PNG_1X1,
    )


class EngineTests(unittest.TestCase):
    def test_contract_shape_and_values(self) -> None:
        result = make_engine().extract("https://example.test/slip.png")
        required = {
            "qrPayload", "ocrText", "ocrAmountText", "ocrTimestamp", "transRef",
            "imagePhash", "metadataSoftware", "elaAnomalyScore", "bankCode",
            "accountNumber", "accountName", "baselineAligned", "layoutMatched",
            "width", "height",
        }
        self.assertTrue(required.issubset(result.keys()))
        self.assertEqual((result["width"], result["height"]), (1, 1))
        self.assertTrue(result["qrValid"])
        self.assertEqual(result["qrAmount"], 1250.0)
        self.assertEqual(result["ocrAmount"], 1250.0)
        self.assertEqual(result["transRef"], "TX123")
        self.assertEqual(result["bankCode"], "KBANK")
        self.assertTrue(result["baselineAligned"])

    def test_degrades_without_optional_deps(self) -> None:
        engine = SlipEngine(qr_decoder=lambda _data: None, ocr_provider=None, fetcher=lambda _url: PNG_1X1)
        result = engine.extract("https://example.test/plain.png")
        self.assertIsNone(result["qrPayload"])
        self.assertIsNone(result["ocrText"])
        self.assertFalse(result["layoutMatched"])
        self.assertGreaterEqual(result["elaAnomalyScore"], 0.0)
        self.assertLessEqual(result["elaAnomalyScore"], 1.0)

    def test_image_size_png(self) -> None:
        self.assertEqual(image_size(PNG_1X1), (1, 1))

    def test_data_url_fetch(self) -> None:
        url = "data:image/png;base64," + base64.b64encode(PNG_1X1).decode()
        self.assertEqual(fetch_image(url), PNG_1X1)
        with self.assertRaises(ValueError):
            fetch_image("ftp://example.test/x.png")

    def test_thai_slip_text(self) -> None:
        self.assertTrue(is_thai_slip_text("โอนเงินสำเร็จ จำนวนเงิน 10.00 บาท"))
        self.assertFalse(is_thai_slip_text("hello"))


class ServerDispatchTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = make_engine()

    def test_health(self) -> None:
        status, payload = dispatch("GET", "/health", None, self.engine)
        self.assertEqual(status, 200)
        self.assertEqual(payload["status"], "ok")

    def test_extract_validation(self) -> None:
        status, payload = dispatch("POST", "/extract", {}, self.engine)
        self.assertEqual(status, 400)
        self.assertIn("imageUrl", payload["error"])

    def test_extract_success(self) -> None:
        status, payload = dispatch("POST", "/extract", {"imageUrl": "https://example.test/s.png"}, self.engine)
        self.assertEqual(status, 200)
        self.assertEqual(payload["transRef"], "TX123")

    def test_extract_failure_is_typed(self) -> None:
        engine = SlipEngine(fetcher=lambda _url: (_ for _ in ()).throw(ValueError("boom")))
        status, payload = dispatch("POST", "/extract", {"imageUrl": "https://x"}, engine)
        self.assertEqual(status, 502)
        self.assertIn("boom", payload["error"])

    def test_unknown_route(self) -> None:
        status, _ = dispatch("GET", "/nope", None, self.engine)
        self.assertEqual(status, 404)


class OcrParsingTests(unittest.TestCase):
    SAMPLE = """โอนเงินสำเร็จ
จำนวนเงิน 1,250.00 บาท
วันที่ 22/12/2569 15:30
รหัสอ้างอิง: TXN123456789
ธนาคารกสิกรไทย
บัญชี xxx-x-x1234-x
ชื่อบัญชี นายสมชาย ใจดี"""

    def test_buddhist_date_normalized_to_iso(self) -> None:
        from app.ocr import normalize_thai_date

        self.assertEqual(normalize_thai_date("22/12/2569 15:30"), "2026-12-22T15:30:00")
        self.assertEqual(normalize_thai_date("1/1/66 09:05"), "2023-01-01T09:05:00")
        self.assertIsNone(normalize_thai_date("no date here"))

    def test_parse_thai_slip_text(self) -> None:
        from app.ocr import parse_thai_slip_text

        evidence = parse_thai_slip_text(self.SAMPLE)
        self.assertEqual(evidence["amount_text"], "1,250.00")
        self.assertEqual(evidence["timestamp"], "2026-12-22T15:30:00")
        self.assertEqual(evidence["trans_ref"], "TXN123456789")
        self.assertEqual(evidence["bank_code"], "KBANK")
        self.assertEqual(evidence["account_number"], "xxx-x-x1234-x")
        self.assertEqual(evidence["account_name"], "นายสมชาย ใจดี")
        self.assertTrue(evidence["baseline_aligned"])
        self.assertTrue(evidence["layout_matched"])

    def test_non_slip_text(self) -> None:
        from app.ocr import parse_thai_slip_text

        evidence = parse_thai_slip_text("hello world")
        self.assertIsNone(evidence["amount_text"])
        self.assertFalse(evidence["layout_matched"])

    def test_ocr_availability_is_boolean(self) -> None:
        from app.ocr import ocr_available

        self.assertIsInstance(ocr_available(), bool)


if __name__ == "__main__":
    unittest.main()
