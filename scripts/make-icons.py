"""Dealsense simgesini üretir: sarı zemin, kırmızı "D".

Çalıştırma: python3 scripts/make-icons.py
Çıktı: public/icon/{16,32,48,128}.png ve assets/logo-1024.png
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

YELLOW = "#FFC72C"
RED = "#D62828"
FONT = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
MASTER = 1024
ROOT = Path(__file__).resolve().parent.parent


def master() -> Image.Image:
    img = Image.new("RGBA", (MASTER, MASTER), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, MASTER - 1, MASTER - 1], radius=int(MASTER * 0.22), fill=YELLOW)
    font = ImageFont.truetype(FONT, int(MASTER * 0.72))
    left, top, right, bottom = d.textbbox((0, 0), "D", font=font)
    x = (MASTER - (right - left)) / 2 - left
    y = (MASTER - (bottom - top)) / 2 - top
    d.text((x, y), "D", font=font, fill=RED)
    return img


def main() -> None:
    img = master()
    (ROOT / "assets").mkdir(exist_ok=True)
    img.save(ROOT / "assets" / "logo-1024.png")
    out = ROOT / "public" / "icon"
    out.mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 48, 128):
        img.resize((size, size), Image.LANCZOS).save(out / f"{size}.png")
        print(f"public/icon/{size}.png")


if __name__ == "__main__":
    main()
