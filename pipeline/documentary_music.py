"""Edit the documentary score and exploration loop from local Sound masters.

Run python -m pipeline.documentary_music from the repository root.
No speech or online generation is involved. Requires FFmpeg and FFprobe.
"""

from __future__ import annotations

import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]
EDITION = ROOT / "web" / "public" / "edition"
MASTERS = ROOT / ".sound"
OUTPUT = EDITION / "score.m4a"
LOOP = EDITION / "explore.m4a"
SAMPLE_RATE = 48_000
LOOP_DURATION = 48
DURATION = 348
OPENING = (36, 30, 85)

# Source duration, in, out, entrance on screen, fade in, fade out,
# and gain in dB at seconds *relative to the trimmed material*.
CUES = (
    # All times include the opening. The string bed runs into the growth curve.
    (85, 0, 83, 34, 10, 6,
     ((0, 13), (7, 12), (18, 11), (27, 15), (54, 16), (60, 18), (83, 16))),
    # The low pedal links the paths to the sharper attack on Japan at 137 s.
    (120, 0, 25, 113, 4.25, 3.1,
     ((0, 17), (11, 18), (15, 15), (16, 15), (20, 17), (25, 16))),
    (70, 0, 66, 125, 2.8, 4.75,
     ((0, 6), (7, 5), (11, 2.4), (33, 2.2), (51, 1.9), (66, 2.4))),
    # Reprise the opening's quieter theme as the countries recover.
    (85, 7, 81, 184, 5, 6,
     ((0, 16), (6, 12), (18, 11), (25, 15.5), (52, 16), (59, 19), (74, 17))),
    (120, 0, 78, 252, 5.5, 5.2,
     ((0, 16), (13, 17), (15, 14), (22, 17), (25, 10), (42, 10),
      (46, 11), (49.85, 6.2), (54, 6.2), (57, 11), (68, 11), (70, 10), (78, 8))),
    # Keep playing across the epilogue edit at 330 s without an extra fade-in.
    (120, 96, 120, 324, 3.0, 2.1,
     ((0, 20), (3, 20), (5, 17), (9, 19), (14, 16), (20, 15), (24, 12))),
)
SOURCES = [*OPENING, *(row[0] for row in CUES)]


def envelope(points: tuple[tuple[float, float], ...]) -> str:
    """Continuous piecewise-linear gain in decibels for FFmpeg's audio frames."""
    db = str(points[-1][1])
    for (a, low), (b, high) in reversed(list(zip(points, points[1:]))):
        slope = (high - low) / (b - a)
        db = f"if(lt(t,{b}),{low}+({slope})*(t-{a}),{db})"
    return f"volume='pow(10,({db})/20)':eval=frame"


def opening() -> str:
    # Sifted grit, tool strikes, furnace and low strings accompany the edit.
    # The last attack at source 30.42 s falls on the 25.5 s title exposure.
    # The strings cross the film boundary without a cut and decay into cue 1.
    strings = envelope(((0, 3.2), (13, 3.2), (23, 11), (26, 15),
                        (33, 14), (39, 16), (45, 13)))
    return (
        "[0:a]aresample=48000,asplit=4[main][pulse][title][rhythm];"
        "[main]atrim=end=25.65,volume=4dB,afade=out:st=24.75:d=0.9[m];"
        "[pulse]asetrate=72000,aresample=48000,highpass=f=60,lowpass=f=1650,"
        "volume=-4dB,adelay=3940:all=1,afade=in:st=5:d=7,afade=out:st=26:d=1.75[p];"
        "[rhythm]highpass=f=260,volume=12dB,afade=in:st=8:d=5,"
        "afade=out:st=25.4:d=1.4[r];"
        "[title]atrim=start=30:end=36,asetpts=PTS-STARTPTS,volume=6.2dB,"
        "afade=in:d=0.18,afade=out:st=4.5:d=1.5,adelay=25080:all=1[z];"
        "[1:a]atempo=1.12,asplit=2[air][flame];"
        "[air]atrim=end=5.94,volume=-2dB,afade=out:st=5.6:d=0.34[a];"
        "[flame]atrim=start=6:end=16,asetpts=PTS-STARTPTS,highpass=f=150,"
        "volume=6dB,afade=in:d=0.55,afade=out:st=7:d=3,adelay=6000:all=1[f];"
        f"[2:a]atrim=start=5:end=50,asetpts=PTS-STARTPTS,{strings},"
        "afade=in:d=5,afade=out:st=39:d=6:curve=qsin,adelay=2020:all=1[h];"
        "[m][p][a][f][h][z][r]amix=inputs=7:normalize=0:duration=longest[lead]"
    )


def mix() -> str:
    parts = [opening()]
    for i, (_, start, end, delay, attack, release, gains) in enumerate(CUES):
        length = end - start
        assert delay + length <= DURATION and length == gains[-1][0]
        parts.append(
            f"[{len(OPENING)+i}:a]atrim=start={start}:end={end},asetpts=PTS-STARTPTS,"
            f"{envelope(gains)},afade=t=in:d={attack}:curve=qsin,"
            f"afade=t=out:st={length-release}:d={release}:curve=qsin,"
            f"adelay={round(delay*SAMPLE_RATE)}S:all=1[stem{i}]"
        )
    parts.append(
        "[lead]" + "".join(f"[stem{i}]" for i in range(len(CUES)))
        + f"amix=inputs={1+len(CUES)}:duration=longest:normalize=0,highpass=f=24,"
        "alimiter=limit=0.75:attack=5:release=90:level=false:latency=true,"
        f"atrim=end_sample={DURATION*SAMPLE_RATE}[out]"
    )
    return ";".join(parts)


def exploration() -> str:
    # A six-second equal-power splice rolls 73–79 s back into 25–31 s.
    # Source 31 s is shared by both ends of the file. 48 seconds at 48 kHz
    # is exactly 2250 AAC frames, so the loop needs no partial end frame.
    return (
        "[0:a]highpass=f=52,lowpass=f=3700,volume=7.4dB,asplit[one][two];"
        "[one]atrim=start=31:end=79,asetpts=PTS-STARTPTS[body];"
        "[two]atrim=start=25:end=31,asetpts=PTS-STARTPTS[head];"
        "[body][head]acrossfade=d=6:c1=qsin:c2=qsin,"
        "afade=t=in:d=0.004,afade=t=out:st=47.996:d=0.004[out]"
    )


def verify(path: Path, seconds: int, target: float) -> None:
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", path,
    ]))
    track, = info["streams"]
    if (track["codec_name"], track["channels"], int(track["sample_rate"]),
            float(track["start_time"]), float(track["duration"]), int(track["duration_ts"])) != (
            "aac", 2, SAMPLE_RATE, 0, seconds, seconds * SAMPLE_RATE):
        raise ValueError(f"Expected a single stereo AAC track of {seconds} seconds")
    report = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-xerror", "-i", path,
        "-af", "silencedetect=n=-65dB:d=0.2,ebur128=peak=true:framelog=verbose",
        "-f", "null", "-",
    ], stderr=subprocess.PIPE, check=True).stderr.decode(errors="replace")
    # The final chord is allowed to decay into silence. The title, chapter
    # transitions and complete exploration loop should retain audible sound.
    cutoff = seconds - 2 if seconds == DURATION else seconds
    if any(float(t) < cutoff for t in re.findall(r"silence_start:\s*([\d.]+)", report)):
        raise ValueError("Unexpected silence in the score")
    result = report.rsplit("Summary:", 1)[-1]
    loudness, peak = map(float, re.findall(r"(?:I|Peak):\s*([-\d.]+)", result))
    print(f"{seconds} s, {loudness} LUFS, {peak} dBTP, {path.stat().st_size} bytes")
    if abs(loudness - target) > 1 or peak > -1.5:
        raise ValueError("Check the mix against the digital masters")


def inputs(masters: list[int]) -> list[str]:
    sources = []
    for duration in masters:
        master, = MASTERS.glob(f"music-{duration}s-*.wav")
        sources.extend(["-i", str(master)])
    return sources


def encode(destination: Path, masters: list[int], filters: str, label: str,
           seconds: int, loudness: float, bitrate: str) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / destination.name
        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-filter_complex_threads", "2",
            *inputs(masters), "-filter_complex", filters, "-map", "[out]",
            "-ar", str(SAMPLE_RATE), "-c:a", "aac", "-b:a", bitrate,
            "-metadata", f"title=ROAD TO $50K | {label}",
            "-metadata", "comment=Edited from the original Sound instrumental scores for databrew.",
            "-movflags", "+faststart", target,
        ], check=True)
        verify(target, seconds, loudness)
        destination.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(target, destination)


if __name__ == "__main__":
    encode(LOOP, [85], exploration(), "Exploration", LOOP_DURATION, -28, "128k")
    encode(OUTPUT, SOURCES, mix(), "Documentary", DURATION, -19, "160k")
