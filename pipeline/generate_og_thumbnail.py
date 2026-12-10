"""Render the feature's social preview from its published WDI observations."""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "web" / "public"
PAPER = "#F6F3EC"
INK = "#17242B"
GREEN = "#084C33"
PANEL = "#10352E"
PEACH = "#F2C4A0"


def font(size, candidates):
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise RuntimeError(f"Install a font from this list to render the preview: {candidates}")


def main():
    dataset = json.loads((PUBLIC / "data/road_to_50k_data.json").read_text(encoding="utf-8"))
    hero = dataset["hero"]
    observations = dataset["race"]["countries"]["KOR"]["series_1980_2025"]
    latin = ["C:/Windows/Fonts/georgia.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"]
    korean = ["C:/Windows/Fonts/malgunbd.ttf", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"]
    image = Image.new("RGB", (1200, 630), PAPER)
    draw = ImageDraw.Draw(image)
    draw.text((54, 27), "databrew", font=font(34, latin), fill=INK)
    draw.text((1146, 49), "ECONOMY  /  DATA JOURNALISM", anchor="rm", font=font(18, latin), fill=INK)
    draw.line((54, 90, 1146, 90), fill=INK, width=3)
    draw.text((54, 138), "ROAD TO $50K", font=font(28, latin), fill=INK)
    draw.text((48, 178), f"${hero['target_usd']:,.0f}", font=font(130, latin), fill=GREEN)
    draw.text((54, 355), "대한민국 5만 달러의 조건", font=font(43, korean), fill=INK)

    draw.rectangle((690, 125, 1146, 473), fill=PANEL)
    draw.text((715, 144), "한국의 1인당 국민소득", font=font(25, korean), fill=PAPER)
    left, right, top, bottom = 720, 1117, 225, 422
    first, last = observations[0]["year"], observations[-1]["year"]
    ceiling = max(hero["target_usd"], max(p["gni_pc"] for p in observations))
    for value in range(0, int(ceiling), 10000):
        ordinate = bottom - (bottom - top) * value / ceiling
        draw.line((left, ordinate, right, ordinate), fill="#4F7165")
    target_y = bottom - (bottom - top) * hero["target_usd"] / ceiling
    for x in range(left, right, 12):
        draw.line((x, target_y, min(x + 6, right), target_y), fill=PEACH, width=2)
    draw.text((right, target_y - 9), f"목표 ${hero['target_usd']:,.0f}", anchor="rs", font=font(17, korean), fill=PEACH)
    previous = None
    for point in observations:
        x = left + (right - left) * (point["year"] - first) / (last - first)
        y = bottom - (bottom - top) * point["gni_pc"] / ceiling
        if previous and point["year"] == previous[0] + 1:
            draw.line((previous[1], previous[2], x, y), fill=PAPER, width=3)
        previous = (point["year"], x, y)
    draw.ellipse((x-5, y-5, x+5, y+5), fill=PEACH)
    draw.text((left, bottom + 7), str(first), font=font(15, latin), fill=PAPER)
    draw.text((right, bottom + 7), str(last), anchor="ra", font=font(15, latin), fill=PAPER)
    draw.line((54, 501, 1146, 501), fill=INK)
    draw.text((54, 526), f"{hero['latest_year']}년 1인당 GNI   ${hero['gni_per_capita_usd']:,.0f}", font=font(28, korean), fill=GREEN)
    draw.text((1146, 548), "World Bank · World Development Indicators", anchor="rm", font=font(18, latin), fill=INK)
    for path in [PUBLIC / "images/og-thumbnail.jpg", PUBLIC / "og-thumbnail.jpg"]:
        image.save(path, quality=91, optimize=True)


if __name__ == "__main__":
    main()
