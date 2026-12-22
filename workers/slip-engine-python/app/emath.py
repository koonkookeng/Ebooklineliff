"""Tiny image-math helpers that need no numpy."""
from __future__ import annotations


def average_hash(image) -> str:
    """64-bit average hash (aHash) as 16 hex chars; Pillow image required."""
    small = image.convert("L").resize((8, 8))
    pixels = list(small.tobytes())
    average = sum(pixels) / len(pixels)
    bits = "".join("1" if pixel > average else "0" for pixel in pixels)
    return f"{int(bits, 2):016x}"
