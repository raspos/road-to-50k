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
START = CHAPTERS[1]
END = CHAPTERS[-1]
HANDLE = 1  # seconds of overlap on each side of the cue
# Seconds from title, source, lens softness, crop, luma gain. Keep some
# highlights behind the SVG. The stage adjusts the final exposure live.
# The city lights and electronics in the Japan and Ireland sequences are
# visual motifs only. Use tight, defocused detail to avoid implying location.
SHOTS = [
    (6,   'traffic',  0.6, '', 0.76),
    (21,  'sunset',   1.6, '', 0.73),
    (36,  'walk',     4.5, 'crop=800:450:300:270', 0.63),
    (47,  'night',    1.8, '', 1.29),
    (64,  'crossing', 1.1, '', 0.95),
    (81,  'harbor',   3.0, 'crop=960:540:160:540', 0.73),
    (95,  'traffic',  5.0, 'crop=864:486:640:594', 0.78),
    (107, 'night',    2.6, 'crop=736:414:292:240', 1.45),
    (122, 'crossing', 9.0, 'crop=672:378:432:676', 1.13),
    (134, 'night',    5.0, 'crop=512:288:0:332', 1.48),
    (146, 'harbor',   1.2, '', 0.76),
    (163, 'chips',    2.4, 'crop=1088:612:0:468', 1.12),
    (178, 'night',    6.0, 'crop=544:306:730:326', 1.48),
    (191, 'crossing', 4.0, 'crop=992:558:0:520', 1.12),
    (205, 'traffic',  4.2, 'crop=1184:666:736:414', 0.72),
    (217, 'chips',    0.7, '', 1.15),
    (233, 'alley',    3.0, '', 0.69),
    (244, 'walk',     2.6, '', 0.68),
    (254, 'crossing', 2.8, 'crop=1184:666:650:412', 1.0),
    (266, 'hill',     1.0, '', 0.72),
    (280, 'han-dawn', 0.7, '', 1.14),
]
assert set(CHAPTERS[1:-1]) <= {s[0] for s in SHOTS}


def probe(path: Path) -> list[dict]:
    return json.loads(sp.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path
    ]))['streams']


def encode(dest: Path, sources: list, graph: str, count: int, rate: int) -> None:
    ff('-filter_complex_threads', 3, *sources, '-filter_complex', graph,
       '-map', '[v]', '-frames:v', count, '-an', '-map_metadata', -1,
       '-c:v', 'libx264', '-crf', 20, '-preset', 'veryfast', '-threads', 4,
       '-g', 36, '-maxrate', f'{rate}k', '-bufsize', f'{rate+1100}k',
       '-video_track_timescale', 24000, dest)
    assert int(probe(dest)[0]['nb_frames']) == count


def plates() -> None:
    # One continuous exposure beneath the entire data layer. Blend neighboring
    # shots directly, with no black dip or empty hold between chapters.
    inputs, graph = [], []
    previous = 's0'
    for i, (at, name, blur, crop, gain) in enumerate(SHOTS):
        src = clips/f'{name}.mp4'
        inputs.extend(['-threads', 1, '-i', src])
        start = at - HANDLE if i else START
        finish = SHOTS[i+1][0] + HANDLE if i+1 < len(SHOTS) else END
        seconds = finish - start
        frames = int(probe(src)[0]['nb_frames'])
        filters = [crop] if crop else []
        filters.extend([
            'scale=960:540:flags=bicubic', 'setsar=1', 'format=yuv420p',
            f'gblur=sigma={blur}', 'eq=saturation=0.65',
            f"lutyuv=y='clip((val-16)*{gain}+16,16,235)':u=val+3:v=val-3",
            # Slow the prepared footage smoothly, respecting 24 and 25 fps
            # source cadence. A shot's two handles belong to its neighbors.
            'settb=AVTB', f'setpts=N*{seconds*1000000}/{frames}',
            f'framerate=fps={FPS}:flags=0', f'settb=1/{FPS}', 'setpts=N',
            'tpad=stop_mode=clone:stop=4', f'trim=end_frame={seconds*FPS}',
            'format=yuv444p',
        ])
        graph.append(f'[{i}:v]' + ','.join(filters) + f'[s{i}]')
        if i:
            graph.append(f'[{previous}][s{i}]xfade=duration={2*HANDLE}:offset={start-START}[b{i}]')
            previous = f'b{i}'

    color = 'format=yuv420p,setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709'
    # Six seconds of true black, reserved for the live title alone.
    graph.append(f'[{previous}]tpad=start={START*FPS},scale=1280:720:flags=bicubic,'
                 f'setsar=1,{color}[v]')
    body = work/'body-continuous.mp4'
    ending = work/'body-8.mp4'
    print('Rendering continuous plates', flush=True)
    encode(body, inputs, ';'.join(graph), END*FPS, 810)
    print('Rendering original epilogue', flush=True)
    encode(ending, ['-reinit_filter', 0, '-threads', 2, '-i', pub/'ending.mp4'],
           f'[0:v]fps={FPS},trim=end_frame={(DURATION-END)*FPS},setpts=N,'
           f'scale=1280:720:flags=lanczos,setsar=1,{color}[v]', (DURATION-END)*FPS, 2700)
    (work/'body.ffconcat').write_text(
        f"file '{body.name}'\nfile '{ending.name}'\n", encoding='utf-8')


def verify(out: Path) -> None:
    video, audio = probe(out)
    assert int(video['nb_frames']) == DURATION * FPS
    assert all(float(s['duration']) == DURATION and float(s['start_time']) == 0
               for s in (video, audio))
    # Decode both streams. Only the title may be a black or static plate
    # before the separately edited epilogue starts.
    markers = sp.check_output([
        'ffmpeg', '-v', 'error', '-xerror', '-threads', '2', '-i', out,
        '-vf', f'trim=end={END},blackdetect=d=0.08:pix_th=0.03:pic_th=0.98,'
               'freezedetect=n=-58dB:d=0.75,metadata=mode=print:file=-',
        '-f', 'null', '-',
    ], text=True)
    for event in ('black_start', 'black_end', 'freezedetect.freeze_start', 'freezedetect.freeze_end'):
        times = [float(row.split('=')[1]) for row in markers.splitlines()
                 if row.startswith(f'lavfi.{event}=')]
        assert times == ([START] if event.endswith('_end') else [0]), (event, times)


def mux() -> None:
    out = work/'web-reel.mp4'
    ff('-f', 'concat', '-safe', 0, '-i', work/'body.ffconcat', '-i', OUTPUT,
       '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart',
       '-metadata', 'comment=databrew | Web background, requires synchronized charts. '
                    'Original music: Sound. See film-credits.txt.', out)
    verify(out)
    shutil.copyfile(out, pub/'documentary.mp4')
    print(out.stat().st_size)


if __name__ == '__main__':
    plates()
    mux()
