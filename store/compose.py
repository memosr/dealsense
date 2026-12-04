"""Mağaza görsellerini üretir: 1280x800 ekran görüntüleri, 440x280 tanıtım görseli, 128x128 mağaza simgesi.

Girdi: store/raw/*.png (node store/shots.mjs ile alınır) ve assets/logo-1024.png
Çıktı: store/images/
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "store" / "raw"
OUT = ROOT / "store" / "images"
OUT.mkdir(parents=True, exist_ok=True)

FONT_DIR = Path("/usr/share/fonts/opentype/inter")
BOLD = str(FONT_DIR / "Inter-Bold.otf")
REG = str(FONT_DIR / "Inter-Regular.otf")

BG = "#FFF6DA"      # açık sarı zemin (logo sarısının açığı)
INK = "#1F2328"
MUTED = "#4B5563"
RED = "#D62828"

LOGO = Image.open(ROOT / "assets" / "logo-1024.png").convert("RGBA")

SHOTS = [
    ("urun", "1-indirim-kontrolu",
     "Eski fiyat iddiasını\nkayıtlarla kontrol et",
     "Sayfadaki eski fiyatı, indirimden önceki\n10 günde kaydettiğimiz fiyatlarla karşılaştırır."),
    ("karsilastir", "2-karsilastirma",
     "Aynı ürünü siteler\narasında karşılaştır",
     "Fiyat, puan, değerlendirme ve kargo\nbilgisi yan yana."),
    ("liste", "3-listem",
     "Takip ettiğin ürünler\ntek listede",
     "Yalnızca senin eklediğin ürünler kaydedilir.\nSayfayı açtıkça fiyat kendiliğinden güncellenir."),
    ("onay", "4-gizlilik",
     "Verilerin\ncihazında kalır",
     "Sunucu yok, hesap yok, analitik yok.\nTüm verileri tek tıkla silebilirsin."),
]


def rounded(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *img.size), radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def card_with_shadow(canvas: Image.Image, card: Image.Image, pos: tuple[int, int], radius: int) -> None:
    shadow = Image.new("RGBA", (card.width + 80, card.height + 80), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((40, 48, 40 + card.width, 48 + card.height), radius, fill=(60, 40, 0, 70))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    canvas.alpha_composite(shadow, (pos[0] - 40, pos[1] - 40))
    canvas.alpha_composite(rounded(card, radius), pos)


def brand(canvas: Image.Image, x: int, y: int, size: int, text_size: int) -> None:
    canvas.alpha_composite(LOGO.resize((size, size), Image.LANCZOS), (x, y))
    d = ImageDraw.Draw(canvas)
    f = ImageFont.truetype(BOLD, text_size)
    top = d.textbbox((0, 0), "Dealsense", font=f)
    d.text((x + size + int(size * 0.35), y + (size - (top[3] - top[1])) // 2 - top[1]), "Dealsense", font=f, fill=INK)


def screenshot(raw: str, name: str, title: str, sub: str) -> None:
    W, H = 1280, 800
    canvas = Image.new("RGBA", (W, H), BG)
    brand(canvas, 96, 96, 56, 30)

    d = ImageDraw.Draw(canvas)
    d.multiline_text((96, 250), title, font=ImageFont.truetype(BOLD, 54), fill=INK, spacing=14)
    d.multiline_text((96, 430), sub, font=ImageFont.truetype(REG, 24), fill=MUTED, spacing=12)

    panel = Image.open(RAW / f"{raw}.png").convert("RGB")
    ph = 700
    pw = round(panel.width * ph / panel.height)
    panel = panel.resize((pw, ph), Image.LANCZOS)
    card_with_shadow(canvas, panel, (W - pw - 110, (H - ph) // 2), 18)

    canvas.convert("RGB").save(OUT / f"{name}.png", optimize=True)


def promo_tile() -> None:
    W, H = 440, 280
    canvas = Image.new("RGBA", (W, H), BG)
    size = 96
    canvas.alpha_composite(LOGO.resize((size, size), Image.LANCZOS), ((W - size) // 2, 40))
    d = ImageDraw.Draw(canvas)
    for text, font, y, fill in (
        ("Dealsense", ImageFont.truetype(BOLD, 34), 152, INK),
        ("Fiyat geçmişi ve şüpheli indirim uyarısı", ImageFont.truetype(REG, 17), 204, MUTED),
    ):
        w = d.textlength(text, font=font)
        d.text(((W - w) / 2, y), text, font=font, fill=fill)
    canvas.convert("RGB").save(OUT / "promo-440x280.png", optimize=True)


def store_icon() -> None:
    # Chrome Web Store: 128x128, görsel 96x96, her kenarda 16 px saydam boşluk
    icon = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    icon.alpha_composite(LOGO.resize((96, 96), Image.LANCZOS), (16, 16))
    icon.save(OUT / "icon-128.png", optimize=True)


for raw, name, title, sub in SHOTS:
    screenshot(raw, name, title, sub)
promo_tile()
store_icon()
for p in sorted(OUT.iterdir()):
    with Image.open(p) as im:
        print(p.name, im.size)
