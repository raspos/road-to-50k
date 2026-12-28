"""Export the first 30 s of the continuous mix for screening the intro alone."""
from . import documentary_music as score
from .score import ff, work

OUT = work / 'threshold.wav'


def mix() -> None:
    ff('-filter_complex_threads', 2, *score.inputs(score.SOURCES),
       '-filter_complex', score.mix(), '-map', '[out]', '-t', 30,
       '-ar', score.SAMPLE_RATE, '-c:a', 'pcm_s24le', OUT)


if __name__ == '__main__':
    mix()
