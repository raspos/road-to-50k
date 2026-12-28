"""Render the 5:18 media clock for the live SVG and caption layers.

Run python -m pipeline.documentary_music, then python -m pipeline.reel.
The separate 30-second intro is not included in this background file.
"""
import json
from pathlib import Path
import shutil
import subprocess as sp

from .documentary_music import CHAPTERS, DURATION, OUTPUT
from .score import clips, ff, pub, work

FPS = 24
CARD = 3.6
# Local B-roll and length. Chapter backgrounds are visual motifs rather
# than location reports. The six charts begin on clean black plates.
SHOTS = [
    (0, 'han-dawn', 6),
    (6, 'traffic', CARD),
    (64, 'crossing', CARD),
    (107, 'night', CARD),
    (146, 'harbor', CARD),
    (217, 'chips', CARD),
    (266, 'hill', CARD),
    (295, 'han-dawn', 5),
    (300, 'ending', 18),
]
assert all(t in [shot[0] for shot in SHOTS] for t in CHAPTERS)


def probe(path: Path) -> list[dict]:
    return json.loads(sp.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path
    ]))['streams']


def plates() -> None:
    entries = []
    for i, (start, name, length) in enumerate(SHOTS):
        finish = SHOTS[i+1][0] if i+1 < len(SHOTS) else DURATION
        count = (finish-start)*FPS
        clip = work/f'body-{i}.mp4'
        print(start, name, count, flush=True)
        src = pub/'ending.mp4' if name == 'ending' else clips/f'{name}.mp4'
        filters = []
        if start == 0:
            # The title is live typography on pure black.
            filters += ['drawbox=c=black:t=fill', 'trim=end=5', 'setpts=1.2*(PTS-STARTPTS)']
        filters += [f'fps={FPS}', f'trim=end_frame={round(FPS*length)}',
                    'setpts=N', 'scale=1280:720:flags=lanczos', 'setsar=1']
        if name != 'ending':
            if name == 'night':
                # Abstract bokeh behind the yen chapter, no identifiable location.
                filters += ['gblur=sigma=5', 'eq=gamma=1.26']
            filters += ['eq=saturation=0.88', 'fade=in:d=0.58',
                        f'fade=out:st={length-0.8}:d=0.74']
        filters += [f'tpad=stop_mode=add:stop={count}', 'format=yuv420p',
                    'setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709']
        ff('-reinit_filter', 0, '-ss', 5 if start == 295 else 0, '-threads', 2,
           '-i', src, '-vf', ','.join(filters), '-frames:v', count,
           '-an', '-map_metadata', -1, '-c:v', 'libx264', '-crf', 20,
           '-preset', 'veryfast', '-threads', 4, '-g', 36,
           '-maxrate', '2700k', '-bufsize', '3800k', '-video_track_timescale', 24000, clip)
        assert int(probe(clip)[0]['nb_frames']) == count
        entries.append(f"file '{clip.name}'\n")
    (work/'body.ffconcat').write_text(''.join(entries), encoding='utf-8')


def mux() -> None:
    out = work/'web-reel.mp4'
    ff('-f', 'concat', '-safe', 0, '-i', work/'body.ffconcat', '-i', OUTPUT,
       '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart',
       '-metadata', 'comment=databrew | Web background, requires synchronized charts. '
                    'Original music: Sound. See film-credits.txt.', out)
    video, audio = probe(out)
    assert int(video['nb_frames']) == DURATION * FPS
    assert all(float(s['duration']) == DURATION and float(s['start_time']) == 0
               for s in (video, audio))
    ff('-xerror', '-threads', 2, '-i', out, '-f', 'null', '-')
    shutil.copyfile(out, pub/'documentary.mp4')
    print(out.stat().st_size)


if __name__ == '__main__':
    plates()
    mux()
