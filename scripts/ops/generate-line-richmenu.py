#!/usr/bin/env python3
"""Generate the LINE OA rich-menu image for kookoobook client auto-login.

Output: scripts/ops/assets/line-richmenu.jpg (2500x843, 4 tappable panels).
The panel geometry must match scripts/ops/line-rich-menu.mjs (GAP=18,
PANEL_W=602, PANEL_TOP=185, PANEL_H=634). Fonts: Noto Sans Thai for Thai text,
DejaVu Sans for Latin (the bundled Noto Thai font has no Latin glyphs).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE / "assets" / "line-richmenu.jpg"
THAI_BOLD = "/usr/share/fonts/truetype/noto/NotoSansThai-Bold.ttf"
THAI_REG = "/usr/share/fonts/truetype/noto/NotoSansThai-Regular.ttf"
LATIN_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
LATIN_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

W, H = 2500, 843
BG_TOP = (7, 13, 26)
BG_BOTTOM = (5, 10, 19)
EMERALD = (16, 185, 129)
GOLD = (245, 196, 81)
BLUE = (56, 189, 248)
MINT = (52, 211, 153)

font_brand = ImageFont.truetype(LATIN_BOLD, 68)
font_tag = ImageFont.truetype(THAI_REG, 38)
font_th_title1 = ImageFont.truetype(THAI_BOLD, 58)
font_th_title2 = ImageFont.truetype(THAI_BOLD, 50)
font_th_big = ImageFont.truetype(THAI_BOLD, 56)
font_th_small = ImageFont.truetype(THAI_REG, 30)
font_latin_sub = ImageFont.truetype(LATIN_BOLD, 32)
font_latin_small = ImageFont.truetype(LATIN_BOLD, 24)
font_initial = ImageFont.truetype(LATIN_BOLD, 78)
font_arrow = ImageFont.truetype(LATIN_BOLD, 82)

img = Image.new("RGB", (W, H), BG_TOP)
d = ImageDraw.Draw(img, "RGBA")
for y in range(H):
    t = y / H
    d.line(
        [(0, y), (W, y)],
        fill=(
            int(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t),
            int(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t),
            int(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t),
        ),
    )

# Ambient Sovereign glows
d.ellipse([W - 760, -380, W + 260, 520], fill=EMERALD + (52,))
d.ellipse([-380, -280, 640, 560], fill=GOLD + (26,))
d.line([(60, 176), (W - 60, 176)], fill=(148, 163, 184, 50), width=2)

# Header
d.text((58, 30), "kookoobook", font=font_brand, fill=GOLD)
tag = "แตะปุ่มเพื่อเข้าสู่ระบบและเข้าใช้งานได้ทันที"
d.text((62, 116), tag, font=font_tag, fill=(209, 224, 242))
tag_w = d.textlength(tag, font=font_tag)
d.rounded_rectangle([62 + tag_w + 24, 114, 62 + tag_w + 214, 166], radius=26, outline=EMERALD + (200,), width=2)
d.text((62 + tag_w + 44, 121), "LINE", font=font_latin_small, fill=(167, 243, 208))

GAP = 18
TOP = 185
BOTTOM = H - 24
PANEL_W = (W - GAP * 5) // 4
PANEL_H = BOTTOM - TOP

panels = [
    {
        "icon": "\u2192",
        "title1": "เข้าสู่ระบบ",
        "title2": "อัตโนมัติ",
        "sub": "AUTO LOGIN",
        "note": "CLIENT FRONTEND",
        "accent": EMERALD,
        "highlight": True,
    },
    {
        "icon": "S",
        "title1": "หน้าร้าน",
        "title2": None,
        "sub": "STOREFRONT",
        "note": None,
        "accent": BLUE,
        "highlight": False,
    },
    {
        "icon": "L",
        "title1": "คลังของฉัน",
        "title2": None,
        "sub": "MY LIBRARY",
        "note": None,
        "accent": GOLD,
        "highlight": False,
    },
    {
        "icon": "M",
        "title1": "มินิแอป",
        "title2": None,
        "sub": "MINI APP",
        "note": None,
        "accent": MINT,
        "highlight": False,
    },
]

for i, panel in enumerate(panels):
    x = GAP + i * (PANEL_W + GAP)
    y = TOP
    cx = x + PANEL_W // 2
    accent = panel["accent"]
    if panel["highlight"]:
        d.rounded_rectangle(
            [x, y, x + PANEL_W, y + PANEL_H],
            radius=38,
            fill=(9, 39, 33, 245),
            outline=EMERALD + (235,),
            width=4,
        )
        d.rounded_rectangle([x + 26, y + 22, x + PANEL_W - 26, y + 62], radius=20, fill=EMERALD + (42,))
        d.text((cx, y + 42), panel["note"], font=font_latin_small, fill=(167, 243, 208), anchor="mm")
        badge_y = y + 128
        r = 66
        d.ellipse([cx - r - 10, badge_y - r - 10, cx + r + 10, badge_y + r + 10], fill=EMERALD + (40,))
        d.ellipse([cx - r, badge_y - r, cx + r, badge_y + r], fill=EMERALD)
        d.text((cx, badge_y - 2), panel["icon"], font=font_arrow, fill=(4, 24, 15), anchor="mm")
        d.text((cx, y + 316), panel["title1"], font=font_th_title1, fill=(240, 253, 244), anchor="mm")
        d.text((cx, y + 384), panel["title2"], font=font_th_title2, fill=(167, 243, 208), anchor="mm")
        d.text((cx, y + 470), panel["sub"], font=font_latin_sub, fill=(245, 196, 81), anchor="mm")
        d.text((cx, y + 530), "เข้าสู่หน้าแรกทันที", font=font_th_small, fill=(148, 197, 180), anchor="mm")
    else:
        d.rounded_rectangle(
            [x, y, x + PANEL_W, y + PANEL_H],
            radius=38,
            fill=(15, 27, 45, 238),
            outline=(148, 163, 184, 110),
            width=3,
        )
        d.rounded_rectangle([x + 28, y + 16, x + PANEL_W - 28, y + 28], radius=6, fill=accent + (255,))
        badge_y = y + 178
        r = 72
        d.ellipse([cx - r, badge_y - r, cx + r, badge_y + r], fill=accent + (255,))
        d.text((cx, badge_y - 2), panel["icon"], font=font_initial, fill=(5, 20, 32), anchor="mm")
        title_y = y + 328 if panel["title2"] is None else y + 310
        d.text((cx, title_y), panel["title1"], font=font_th_big, fill=(232, 240, 250), anchor="mm")
        d.text((cx, title_y + 92), panel["sub"], font=font_latin_sub, fill=(148, 168, 192), anchor="mm")
        d.rounded_rectangle([cx - 46, y + PANEL_H - 56, cx + 46, y + PANEL_H - 50], radius=3, fill=accent + (200,))

OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT, quality=88, optimize=True)
print(f"saved {OUT} ({OUT.stat().st_size} bytes)")
