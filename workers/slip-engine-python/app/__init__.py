"""Slip engine worker: QR/OCR/forensics extraction behind a small JSON API.

The NestJS backend talks to this service through
`HttpSlipVisionAdapter` (`SLIP_INTERNAL_ENGINE_URL`) and expects the
`VisionExtraction` shape returned by `/extract`.
"""
