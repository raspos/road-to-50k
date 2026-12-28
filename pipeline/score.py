"""Render the two standalone films. python -m pipeline.score from repository root.
Local masters are private. Obtain the clips in docs/clips.md, then store the
prepared silent sources in artifacts/director/work/clips. FFmpeg 7+ required.
"""
from pathlib import Path
import json
import subprocess as sp
import sys

pub = Path('web/public/edition')
art = Path('artifacts/director')
work = art / 'work'
work.mkdir(exist_ok=True, parents=True)
clips = work / 'clips'
if not clips.exists():
    clips = pub / 'clips'
credits = json.loads((pub / 'photos/credits.json').read_text('utf-8-sig'))


def ff(*args):
    sp.run(['ffmpeg','-v','error','-y','-filter_threads','2',*map(str,args)], check=True)


def master(n):
    return next(Path('.sound').glob(f'music-{n}s-*.wav'))


def film(name, plan, audio, filters):
    manifest = []
    notes = ['databrew | Music: original score, Sound | Edited, graded, cropped sources:']
    for i, (src, last, *camera) in enumerate(plan):
        count = round((last - (plan[i-1][1] if i else 0))*24)
        cut = work / f'{name}-{i:02}.mp4'
        print(cut.name, src, count, flush=True)
        if camera:
            a,b,x,y = camera
            source = pub / 'photos' / (src + '.webp')
            c = next(item for item in credits if item['file']==source.name)
            notes.append(' | '.join(str(c[k]) for k in ('author','title','date','source','license','licenseUrl')))
            # Sub-pixel movement on HD display, horizontal and vertical framing
            # in source coordinates. No synthetic reconstruction of people.
            t = f'on/{count-1}'
            vf = (f"scale=5760:3240:force_original_aspect_ratio=increase:force_divisible_by=2,"
                  f"crop=5760:3240:(iw-ow)*{x}:(ih-oh)*{y},format=yuv444p,"
                  f"zoompan=z='{a}+({b-a})*({t})':x='(iw-iw/zoom)*{x}':y='(ih-ih/zoom)*{y}':d={count}:fps=24:s=1920x1080")
            if last<=10 and name=='intro':
                vf += ',eq=contrast=1.065:brightness=-0.014:saturation=0,noise=c0s=3:c0f=t+u'
        else:
            source = clips / (src + '.mp4')
            vf = 'fps=24,scale=1920:1080,eq=saturation=0.9:contrast=1.035'
            notes.append('Pexels / '+src+' (see clips.md)')
        if name=='intro' and last==30:
            vf += ',fade=t=out:st=2.5:d=4.45'
        if name=='ending' and last==18:
            vf += ',fade=t=out:st=3.65:d=1.3'
        ff('-threads',3,'-i',source,'-an','-vf',vf+',setsar=1,format=yuv420p','-frames:v',count,
           '-c:v','libx264','-threads',4,'-preset','veryfast','-crf',19,'-maxrate','5400k',
           '-bufsize','6100k','-g',48,'-video_track_timescale',24000,cut)
        manifest.append(f"file '{cut.name}'\n")
    index = work/(name+'.txt')
    index.write_text(''.join(manifest),'utf-8')
    ff('-f','concat','-safe',0,'-i',index,'-i',master(audio),'-map','0:v','-map','1:a',
       '-c:v','copy','-af',filters,'-c:a','aac','-b:a','160k','-metadata','comment='+'\n'.join(notes),
       '-movflags','+faststart',pub/(name+'.mp4'))
    ff('-i',pub/(name+'.mp4'),'-frames:v',1,'-vf','scale=1600:900','-q:v',2,pub/(name+'.jpg'))
    ff('-reinit_filter',0,'-i',pub/(name+'.mp4'),'-vf','fps=1,scale=300:168,tile=5x6','-frames:v',1,'-q:v',3,work/(name+'-proof.jpg'))


if __name__=='__main__':
    if 'ending' not in sys.argv:
        film('intro', [
            ('war',3,1.235,1.025,.455,.898), ('rebuild',5,1.053,1.212,.476,.454),
            ('radio',7.65,1.12,1.317,.316,.37), ('road',9.95,1.007,1.21,.521,.573),
            ('exports',12,1.16,1.01,.53,.61), ('digital',13.75,1.035,1.17,.5,.54),
            ('ship',15.65,1.18,1.04,.5,.55), ('traffic',19), ('chips',20.65),
            ('port',22.5,1.05,1.2,.57,.51), ('metro',30,1.195,1.002,.71,.56)
        ],45,'atrim=end=23,asetpts=PTS-STARTPTS,atempo=0.92,apad,atrim=duration=25,afade=t=out:st=24.98:d=0.02,apad,atrim=duration=30')
    if 'intro' not in sys.argv:
        film('ending', [('walk',4),('alley',7.5),('sunset',13),('together',18,1.2,1.015,.53,.64)],
             120,'atrim=start=102:end=120,asetpts=PTS-STARTPTS,afade=t=in:d=0.55,afade=t=out:st=16:d=1.9')
