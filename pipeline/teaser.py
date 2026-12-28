"""Cut the 17.5s promotional clip. Run from the checkout with Python, Pillow and FFmpeg.

The title and intertitle are exclusive to this trailer. The published text-free
intro is a read-only source for the montage and the original score.
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
EDITION = WEB / "public" / "edition"
INTRO = EDITION / "intro.mp4"
DIRECTOR = ROOT / "artifacts" / "director"
WORK = DIRECTOR / "work"
OUT = DIRECTOR / "teaser.mp4"
FPS = 24
SIZE = (1920, 1080)
# Inclusive first frame, duration in frames. All cuts come from the master.
SHOTS = [
    (10, 39),   # Seoul, 1950
    (133, 30),  # Seoul, 1960
    (185, 26),  # loom, AI reenactment
    (287, 21),  # car body
    (347, 19),  # port
    (483, 15),  # wafer, AI reenactment
    (580, 30),  # Seoul, bridge lights
]
BREAK_FRAMES, PLOT_FRAMES, END_FRAMES = 33, 117, 90
MONTAGE = sum(length for _, length in SHOTS)
TOTAL = MONTAGE + BREAK_FRAMES + PLOT_FRAMES + END_FRAMES


def metadata(path: Path):
    info = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)
    ])
    return json.loads(info)


def title_layers(folder: Path) -> tuple[Path, Path]:
    """Typeset transparent lettering with the fonts shipped with the feature."""
    serif = WEB / "public" / "fonts" / "serif.woff2"
    sans = WEB / "public" / "fonts" / "pretendard.woff2"
    outfit = WEB / "src" / "fonts" / "outfit-latin-wght-normal.woff2"

    def center(canvas, label, y, family, size, weight, color, tracking=0):
        face = ImageFont.truetype(str(family), size)
        face.set_variation_by_axes([weight])
        draw = ImageDraw.Draw(canvas)
        if not tracking:
            draw.text((960, y), label, font=face, fill=color, anchor="mm")
            return
        widths = [face.getlength(char) for char in label]
        x = (1920 - sum(widths) - tracking * (len(widths) - 1)) / 2
        for char, width in zip(label, widths):
            draw.text((round(x), y), char, font=face, fill=color, anchor="lm")
            x += width + tracking

    pause = Image.new("RGB", SIZE, "#000000")
    center(pause, "그런데.", 532, sans, 103, 550, "#ffffff")
    end = Image.new("RGBA", SIZE)
    center(end, "databrew.", 267, outfit, 49, 660, "#f3c685")
    center(end, "5만 달러, 그 이후", 475, serif, 148, 630, "#f7f4ed")
    center(end, "ROAD TO $50K", 634, outfit, 40, 530, "#efc58b", 10)
    center(end, "한국은 그 선을 지킬 수 있을까.", 808, sans, 50, 430, "#e6eaf0")
    a, b = folder / "intertitle.png", folder / "title.png"
    pause.save(a)
    end.save(b)
    return a, b


def assemble(folder: Path):
    pause, title = title_layers(folder)
    movie = folder / "master.mp4"
    choose = "+".join(f"between(n,{start},{start+length-1})" for start, length in SHOTS)
    # A left-to-right reveal preserves the complete axes, values and annotations.
    # Standardize frame properties before joining the mixed footage.
    filters = ";".join([
        f"[0:v]select='{choose}',setpts=N/({FPS}*TB),setsar=1,format=yuv420p,"
        "setparams=colorspace=bt709,fade=in:nb_frames=7[history]",
        f"[1:v]trim=end_frame={BREAK_FRAMES},setpts=PTS-STARTPTS,format=yuv420p,"
        "fade=in:start_frame=2:nb_frames=5,fade=out:start_frame=26:nb_frames=5[break]",
        "[2:v]format=yuv444p,split=2[left][right]",
        "[left]drawbox=x=180:y=257:w=1648:h=522:color=0x0e1925:t=fill,"
        "drawbox=x=180:y=517:w=1492:h=2:color=0x837c6d:t=fill[blank]",
        "[blank][right]xfade=transition=wiperight:duration=1.7:offset=0.125,"
        f"trim=end_frame={PLOT_FRAMES},setpts=PTS-STARTPTS,format=yuv420p,"
        "fade=in:nb_frames=6,fade=out:start_frame=108:nb_frames=9[chart]",
        # The social poster supplies the defocused background behind the lockup.
        "[3:v]scale=480:270:force_original_aspect_ratio=increase,crop=480:270,setsar=1,"
        "gblur=sigma=21,eq=brightness=-0.035:saturation=0.82,scale=1920:1080,setsar=1[bg]",
        f"[bg][4:v]overlay=0:0,trim=end_frame={END_FRAMES},setpts=PTS-STARTPTS,"
        "format=yuv420p,fade=in:nb_frames=11,fade=out:start_frame=80:nb_frames=10[title]",
        "[history][break][chart][title]concat=n=4:v=1:a=0,fps=24,format=yuv420p[v]",
        # Use only the master score before 25 seconds. The pause is deliberate.
        "[0:a]atrim=start=6.0:end=13.5,asetpts=PTS-STARTPTS,"
        "afade=in:d=0.18,afade=out:st=7.43:d=0.07[up]",
        "anullsrc=r=48000:cl=stereo,atrim=duration=1.375[quiet]",
        "[0:a]atrim=start=14.875:end=23.5,asetpts=PTS-STARTPTS,"
        "afade=in:d=0.45,afade=out:st=7.45:d=1.175[tail]",
        "[up][quiet][tail]concat=n=3:v=0:a=1[a]",
    ])
    driver = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
              "-filter_complex_threads", "3", "-reinit_filter", "0",
              "-threads", "3", "-i", str(INTRO)]
    for still in (pause, DIRECTOR / "line.png", EDITION / "social.jpg", title):
        driver += ["-framerate", str(FPS), "-loop", "1", "-threads", "1", "-i", str(still)]
    subprocess.run(driver + [
        "-filter_complex", filters, "-map", "[v]", "-map", "[a]", "-t", str(TOTAL/FPS),
        "-map_metadata", "0", "-metadata",
        "comment=Trailer. AI reenactments at 2.88–3.96 s and 5.63–6.25 s. Source film credits: "
        + metadata(INTRO)["format"]["tags"]["comment"], "-metadata", "title=5만 달러, 그 이후 | ROAD TO $50K · databrew",
        "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-threads", "4",
        "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_range", "tv",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(movie),
    ], check=True)
    source = metadata(INTRO)
    proof = metadata(movie)
    assert proof["format"]["tags"]["comment"].endswith(source["format"]["tags"]["comment"])
    video, audio = proof["streams"]
    assert int(video["nb_frames"]) == TOTAL and (video["width"], video["height"]) == SIZE
    assert video["r_frame_rate"] == "24/1" and audio["channels"] == 2
    assert all(abs(float(s["duration"]) - TOTAL/FPS) < 0.03 for s in (video, audio))
    shutil.copyfile(movie, OUT)
    print(OUT, TOTAL, "frames", TOTAL/FPS, "seconds", OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    WORK.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="teaser-", dir=WORK) as staging:
        assemble(Path(staging))
