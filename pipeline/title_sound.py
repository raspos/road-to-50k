"""Edit the project's Sound masters into a single opening and title cue."""
from .score import work, master, ff

OUT=work/'threshold.wav'

def mix():
    # Keep the irregular, granular rattle audible on speakers that roll off the
    # sub bass. The blows in the effects take are placed on the archive tool.
    filters = """
[0:a]aresample=48000,asplit=4[main][pulse][end][rhythm];
[main]atrim=end=27.3,volume=4dB,afade=t=out:st=26.75:d=.55[m];
[pulse]asetrate=72000,aresample=48000,highpass=f=60,lowpass=f=1650,volume=-4dB,
adelay=3940:all=1,afade=t=in:st=5:d=7,afade=t=out:st=26.85:d=.25[p];
[rhythm]highpass=f=260,volume=12dB,afade=t=in:st=8:d=5,afade=t=out:st=26.65:d=0.4[r];
[end]atrim=start=30:end=36,asetpts=PTS-STARTPTS,volume=3dB,
afade=in:d=.18,afade=out:st=4:d=2,adelay=30000:all=1[z];
[1:a]atempo=1.12,asplit=2[air][flame];
[air]atrim=end=5.94,volume=-2dB,afade=out:st=5.6:d=.34[a];
[flame]atrim=start=6,asetpts=PTS-STARTPTS,highpass=f=150,volume=6dB,afade=in:st=0:d=.55,afade=out:st=7:d=3,adelay=6000:all=1[f];
[2:a]atrim=start=5:end=30.8,asetpts=PTS-STARTPTS,volume='1.45+1.8*clip((t-13)/11,0,1)':eval=frame,
afade=in:d=5,afade=out:st=24.35:d=1.45,adelay=2020:all=1[h];
[m][p][a][f][h][z][r]amix=inputs=7:normalize=0:duration=longest,highpass=f=25,
alimiter=limit=.73:attack=5:release=110:level=0:latency=true,apad,atrim=end=36[out]
""".replace('\n','').replace('d=.','d=0.')
    ff('-i',master(36),'-i',master(30),'-i',master(85),'-filter_complex',filters,'-map','[out]','-c:a','pcm_s24le',OUT)
if __name__=='__main__':
    mix()
