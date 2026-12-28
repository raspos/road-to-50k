"""Render the five silent, full-screen cuts between data sequences.

Run python -m pipeline.reel from the repo root. The prepared Pexels sources
and their licensing details are listed in docs/clips.md. The web player
supplies timing and audio from score.m4a. All graphics are rendered live.
"""
import json
from pathlib import Path
import shutil
import subprocess as sp

from .score import clips, ff, pub, work

FPS = 24
# Source, first frame, seconds, shot-specific corrections.
# For the 25 fps sources play every selected frame once at 24 fps.
# The city lights in the yen sequence are symbolic. Defocus the intersection
# and crop out the signage so Seoul does not stand in for a Japanese city.
CUTS = (
    ('night', 0, 8, 'hqdn3d=1.5:1.2:2.5:1.8,eq=gamma=1.2:saturation=0.84'),
    ('crossing', 12, 5, 'crop=1152:648:364:388,gblur=sigma=8:steps=3,'
                         'eq=contrast=1.12:saturation=0.69:gamma=1.06'),
    ('harbor', 0, 5, 'eq=gamma=0.89:contrast=1.06:saturation=0.75'),
    ('chips', 15, 5, 'eq=gamma=1.1:contrast=1.07:saturation=0.74'),
    ('hill', 0, 5, 'eq=gamma=0.88:contrast=1.05:saturation=0.8'),
)


def verify(path: Path, seconds: int) -> None:
    info = json.loads(sp.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path
    ]))
    stream, = info['streams']
    assert stream['codec_name'] == 'h264'
    assert (stream['width'], stream['height']) == (1280, 720)
    assert stream['avg_frame_rate'] == f'{FPS}/1'
    assert int(stream['nb_frames']) == seconds * FPS
    assert float(stream['start_time']) == 0 and float(stream['duration']) == seconds
    markers = sp.check_output([
        'ffmpeg', '-v', 'error', '-xerror', '-threads', '2', '-i', path,
        '-vf', 'blackdetect=d=0.08:pix_th=0.03:pic_th=0.98,'
               'freezedetect=n=-58dB:d=0.75,metadata=mode=print:file=-',
        '-f', 'null', '-',
    ], text=True)
    assert 'lavfi.black_start' not in markers and 'freeze_start' not in markers, markers


def plates() -> None:
    for i, (name, offset, seconds, correction) in enumerate(CUTS, 1):
        count = seconds * FPS
        clip = work / f'bridge-{i}.mp4'
        filters = [
            f'trim=start_frame={offset}:end_frame={offset+count}',
            f'settb=1/{FPS}', 'setpts=N', correction,
            'scale=1280:720:flags=lanczos', 'setsar=1',
            'colorbalance=rs=-0.014:bs=0.025:bm=0.02:rh=0.014:bh=-0.014',
            'vignette=angle=PI/6:dither=0', 'format=yuv420p',
            'setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709',
        ]
        ff('-threads', 2, '-i', clips/f'{name}.mp4', '-map', '0:v', '-an',
           '-vf', ','.join(filters), '-r', FPS, '-fps_mode', 'cfr',
           '-map_metadata', -1, '-c:v', 'libx264', '-crf', 17,
           '-preset', 'medium', '-threads', 4, '-g', FPS,
           '-maxrate', '3700k', '-bufsize', '5800k', '-video_track_timescale', 24000,
           '-metadata', f'comment=databrew | Pexels {name}.mp4 | See film-credits.txt',
           '-movflags', '+faststart', clip)
        verify(clip, seconds)
        shutil.copyfile(clip, pub / clip.name)
        print(f'{clip.name} | {count} frames | {clip.stat().st_size} bytes', flush=True)


if __name__ == '__main__':
    plates()
