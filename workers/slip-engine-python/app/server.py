"""Dependency-free JSON API for the slip engine.

Endpoints (consumed by the NestJS backend):
  GET  /health  -> {"status": "ok", "engine": ..., "capabilities": {...}}
  POST /extract -> {"imageUrl": "https://..." | "data:image/png;base64,..."}
                    -> VisionExtraction JSON

Run: python -m app.server --host 0.0.0.0 --port 8000
"""
from __future__ import annotations

import argparse
import importlib.util
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .engine import SlipEngine
from .ocr import default_ocr_provider, ocr_available

MAX_BODY_BYTES = 1024 * 1024


def capabilities() -> dict:
    def has(module: str) -> bool:
        try:
            return importlib.util.find_spec(module) is not None
        except (ImportError, ValueError):
            return False

    return {"qr": has("pyzbar"), "pillow": has("PIL"), "ocr": ocr_available()}


def dispatch(method: str, path: str, body: object, engine: SlipEngine) -> tuple[int, dict]:
    route = path.split("?", 1)[0]
    if method == "GET" and route == "/health":
        return 200, {"status": "ok", "engine": "slip-engine-python", "capabilities": capabilities()}
    if method == "POST" and route == "/extract":
        image_url = body.get("imageUrl") if isinstance(body, dict) else None
        if not image_url:
            return 400, {"error": "imageUrl is required"}
        try:
            return 200, engine.extract(str(image_url))
        except Exception as exc:  # noqa: BLE001 - surface a typed JSON error, never crash the worker
            return 502, {"error": f"extract failed: {exc}"}
    return 404, {"error": "not found"}


class SlipEngineHandler(BaseHTTPRequestHandler):
    engine = SlipEngine(ocr_provider=default_ocr_provider())
    server_version = "SlipEngine/1.0"

    def _send(self, status: int, payload: dict) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("content-length", str(len(data)))
        self.send_header("cache-control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802 - http.server API
        status, payload = dispatch("GET", self.path, None, self.engine)
        self._send(status, payload)

    def do_POST(self) -> None:  # noqa: N802 - http.server API
        raw_length = self.headers.get("content-length", "0")
        try:
            length = int(raw_length)
        except ValueError:
            length = 0
        if length > MAX_BODY_BYTES:
            self._send(413, {"error": "body too large"})
            return
        raw = self.rfile.read(length) if length > 0 else b""
        try:
            body = json.loads(raw.decode("utf-8")) if raw else {}
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send(400, {"error": "invalid JSON body"})
            return
        status, payload = dispatch("POST", self.path, body, self.engine)
        self._send(status, payload)

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002 - http.server API
        print(f"[slip-engine] {self.address_string()} {format % args}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Slip engine JSON API")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)

    httpd = ThreadingHTTPServer((args.host, args.port), SlipEngineHandler)
    print(f"[slip-engine] listening on http://{args.host}:{args.port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
