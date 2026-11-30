import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base_img_path = os.path.join(base_dir, "web", "public", "images", "cover-seoul.jpg")

img = Image.open(base_img_path).convert("RGB")

# Crop and scale to 1200 x 630
aspect = W / H
img_aspect = img.width / img.height

if img_aspect > aspect:
    new_h = H
    new_w = int(H * img_aspect)
else:
    new_w = W
    new_h = int(W / img_aspect)

img = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
left = (img.width - W) // 2
top = (img.height - H) // 2
img = img.crop((left, top, left + W, top + H))

# Add dark editorial gradient scrim overlay
overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
draw_ol = ImageDraw.Draw(overlay)

for y in range(H):
    alpha = int(120 + (y / H) * 115)
    draw_ol.line([(0, y), (W, y)], fill=(8, 14, 12, alpha))

img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
draw = ImageDraw.Draw(img)

# Fonts
font_serif_path = r"C:\Windows\Fonts\georgiab.ttf"
font_sans_path = r"C:\Windows\Fonts\malgunbd.ttf"

font_kicker = ImageFont.truetype(font_sans_path, 21)
font_title_en = ImageFont.truetype(font_serif_path, 86)
font_title_ko = ImageFont.truetype(font_sans_path, 42)
font_lead = ImageFont.truetype(font_sans_path, 23)
font_badge = ImageFont.truetype(font_sans_path, 19)
font_stat_num = ImageFont.truetype(font_serif_path, 44)
font_stat_ko = ImageFont.truetype(font_sans_path, 32)

# Top green accent bar
draw.rectangle([(0, 0), (W, 7)], fill=(25, 194, 134))

# 1. Kicker
draw.text((70, 68), "2027 NEW YEAR SPECIAL  |  DataBrew", fill=(25, 194, 134), font=font_kicker)

# 2. Main Title: ROAD TO $50K
draw.text((72, 114), "ROAD TO $50K", fill=(0, 0, 0), font=font_title_en)
draw.text((70, 112), "ROAD TO $50K", fill=(255, 255, 255), font=font_title_en)

# 3. Subtitle: 대한민국 소득 5만 달러의 조건
draw.text((72, 232), "대한민국 소득 5만 달러의 조건", fill=(10, 15, 12), font=font_title_ko)
draw.text((70, 230), "대한민국 소득 5만 달러의 조건", fill=(246, 243, 236), font=font_title_ko)

# 4. Lead: 한국은 무엇으로 다음 1만 달러를 벌 것인가.
draw.text((70, 302), "한국은 무엇으로 다음 1만 달러를 벌 것인가.", fill=(200, 214, 208), font=font_lead)

# 5. Clean divider rule
draw.line([(70, 362), (1130, 362)], fill=(255, 255, 255, 50), width=2)

# 6. Bottom Key Milestone Band
# Box 1: 대한민국 1인당 국민소득 $36,849
draw.rectangle([(70, 395), (395, 545)], fill=(13, 22, 19), outline=(35, 55, 45), width=2)
draw.text((95, 415), "대한민국 1인당 국민소득", fill=(160, 175, 168), font=font_badge)
draw.text((95, 455), "$36,849", fill=(25, 194, 134), font=font_stat_num)

# Box 2: 5만 달러까지 남은 금액 +$13,151
draw.rectangle([(425, 395), (750, 545)], fill=(13, 22, 19), outline=(35, 55, 45), width=2)
draw.text((450, 415), "5만 달러까지 남은 금액", fill=(160, 175, 168), font=font_badge)
draw.text((450, 455), "+$13,151", fill=(246, 243, 236), font=font_stat_num)

# Box 3: 1980–2025 글로벌 소득 레이스
draw.rectangle([(780, 395), (1130, 545)], fill=(13, 22, 19), outline=(35, 55, 45), width=2)
draw.text((805, 415), "1980–2025 글로벌 소득 레이스", fill=(160, 175, 168), font=font_badge)
draw.text((805, 460), "7개국 성장 DNA 분석", fill=(246, 243, 236), font=font_stat_ko)

# Output paths
out1 = os.path.join(base_dir, "web", "public", "images", "og-thumbnail.jpg")
out2 = os.path.join(base_dir, "web", "public", "og-thumbnail.jpg")
out_brain = r"C:\Users\kimwo\.gemini\antigravity\brain\6cdea96b-223d-49bf-85f1-950c0ea00eab\og-thumbnail.jpg"

img.save(out1, quality=92, optimize=True)
img.save(out2, quality=92, optimize=True)
img.save(out_brain, quality=92, optimize=True)
print("Successfully generated OG thumbnail:", out1)
