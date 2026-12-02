#!/usr/bin/env python3
# Run: python3 scripts/generate-icons.py
"""Generate generic PWA PNG icons for phanix-kit in public/."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT_DIR / "public"
SIZES = (192, 512)
BACKGROUND_COLOR = "#0f172a"
TEXT_COLOR = "#f8fafc"
LABEL = "pk"

FONT_CANDIDATES = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
)


def load_font(pixel_size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in FONT_CANDIDATES:
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, pixel_size)
    return ImageFont.load_default(size=pixel_size)


def generate_icon(size: int) -> Path:
    image = Image.new("RGB", (size, size), BACKGROUND_COLOR)
    draw = ImageDraw.Draw(image)
    font = load_font(int(size * 0.46))
    bbox = draw.textbbox((0, 0), LABEL, font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]
    x = (size - text_width) / 2 - bbox[0]
    y = (size - text_height) / 2 - bbox[1]
    draw.text((x, y), LABEL, fill=TEXT_COLOR, font=font)

    output_path = PUBLIC_DIR / f"icon-{size}x{size}.png"
    image.save(output_path, format="PNG")
    return output_path


def main() -> None:
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        path = generate_icon(size)
        print(f"Generated {path.relative_to(ROOT_DIR)}")


if __name__ == "__main__":
    main()
