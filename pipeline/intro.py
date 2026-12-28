"""30s title prologue, 24 fps. Run python -m pipeline.intro in the checkout.
Private moving sources in artifacts/director/work. See docs/intro.md.
"""
import json
import random
import math
import subprocess as sp
import shutil
from PIL import Image, ImageDraw, ImageFilter
from .score import ff, work, art, pub
from .title_sound import mix, OUT

ARCH="eq=saturation=0:contrast=1.18:gamma=.88,colorbalance=bs=.027:rs=-.014:bm=.012"
STEEL="eq=saturation=.68:contrast=1.075:brightness=-.007,colorbalance=bs=.035:rs=-.009"
NIGHT=("zscale=transfer=linear:npl=620,format=gbrpf32le,zscale=primaries=bt709,"
       "tonemap=tonemap=mobius:param=0.29:desat=1.7,"
       "zscale=transfer=bt709:matrix=bt709:range=limited,format=yuv420p,"
       "eq=gamma=.75:contrast=1.095:saturation=.48,"
       "colorbalance=rs=-.018:bs=.035:rm=-.015:bm=.068:rh=.022:bh=-.04")
# End frame exclusive, master name, source in (seconds), gate, grading, portrait focus
CUTS=[
 (72,'history/ruins',.54,'crop=632:356:10:66',ARCH+',fade=in:d=0.52',45),
 (111,'history/salvage',.78,'crop=632:356:10:30',ARCH,58),
 (150,'history/hands',1.4,'crop=570:320:52:46',ARCH+',fade=out:st=1.12:d=0.52',51),
 (228,'reenactment/embers',7/24,'',"hue=s='min(.82,.07+.41*t)',eq=contrast=1.055,fade=in:d=0.40",51),
 # Crop the illegible simulated container registration marks out of the shot.
 (325,'reenactment/embers',92/24,'crop=1160:652:438:6',STEEL,61),
 (400,'reenactment/embers',8.40,'crop=1760:990:80:58',STEEL,50),
 # Right-to-left light across the die grid lines up with the cross street at 45%.
 (481,'reenactment/wafer',1.59,'crop=1456:820:224:120',
     'eq=saturation=.31:gamma=.80:contrast=1.06,colorbalance=rh=.04:gh=-.012:bh=-.095:bm=.037',50),
 (546,'reenactment/embers',294/24,'',STEEL,50),
 (720,'urban/37522118',1.47,'',NIGHT+',fade=out:st=4.26:d=2.58,tpad=stop=12',60)
]
CREDIT=('1950 Seoul | U.S. Army Signal Corps, 111-ADC-8403. Courtesy: National Archives and Records Administration. '
        'Runway AI interpretations: steel, port, container grid, wafer and intersection. Dust: composited. '
        'Seoul at twilight: Jueon Kim / Pexels License https://www.pexels.com/license/. '
        'Original music and sound design: Sound. Edited for databrew.')

def motes():
    """An optical bridge across three cuts. Ash retains inertia and warms in flight."""
    rng=random.Random(1950)
    grains=[]
    for burst,n in [(116,155),(137,310),(171,90),(215,105)]:
        for _ in range(n):
            spark=burst>=171
            size=rng.choices([0,1,2],[.71,.23,.06])[0]
            grains.append((burst+rng.uniform(0,12),rng.uniform(40,80),
              rng.gauss(500,142 if not spark else 27),rng.gauss(360 if not spark else 508,50 if not spark else 16),
              rng.uniform(12,145) if not spark else rng.uniform(42,360),rng.uniform(28,185) if not spark else rng.uniform(90,425),
              size, rng.random()))
    cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-s','960x540','-pix_fmt','rgb24',
         '-r','24','-i','-','-an','-c:v','libx264','-threads','3','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',str(work/'grit.mp4')]
    with sp.Popen(cmd,stdin=sp.PIPE) as p:
        for frame in range(108,252):
            layers=[Image.new('RGB',(960,540)) for _ in range(3)]
            draw=[ImageDraw.Draw(l) for l in layers]
            for birth,life,x,y,v,u,k,a in grains:
                age=frame-birth
                if age<=0 or age>=life:continue
                t=age/24
                g=26 if birth<171 else 111
                dx=v*(1-math.exp(-.75*t))/.75
                dy=g*t*t/2-u*t
                glow=min(1,age/6,(life-age)/16,(252-frame)/19)
                glow*=.36+.64*a
                warp=max(0,min(1,(frame-147)/41))
                pal=(242,238-108*warp,230-174*warp)
                r=glow*(.72 if not k else .48)
                x+=dx
                y+=dy
                draw[k].line((x,y,x-min(8,v/55),y+(u-g*t)/54),tuple(round(v*r) for v in pal),width=[1,2,5][k])
            out=layers[0]
            for i in (1,2):
                blur=layers[i].filter(ImageFilter.GaussianBlur(1.2 if i==1 else 4))
                from PIL import ImageChops
                out=ImageChops.add(out,blur)
            p.stdin.write(out.tobytes())
    assert p.returncode==0

def check(path,expected,size=(1920,1080)):
    info=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))
    v=info['streams'][0]
    assert (v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==(*size,'24/1',expected),v

def render(reuse=False):
    if not reuse:
        mix()
        motes()
    prev=0
    playlist=[]
    for j,(end,name,start,gate,grade,pos) in enumerate(CUTS):
        cut=work/f'time-{j}.mp4'
        print(prev,end,name,flush=True)
        playlist.append(f"file '{cut.name}'")
        if not reuse or not cut.exists():
            filters=['fps=24',gate,'scale=1920:1080:flags=lanczos',grade,'setsar=1','format=yuv420p',
                'setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709']
            ff('-threads',3,'-ss',start,'-i',work/(name+'.mp4'),'-vf',','.join(filter(None,filters)),
               '-map_metadata',-1,'-an','-frames:v',end-prev,'-c:v','libx264','-threads',3,
               '-crf',13,'-preset','ultrafast','-video_track_timescale',24000,cut)
        check(cut,end-prev)
        prev=end
    index=work/'title.ffconcat'
    index.write_text('\n'.join(playlist)+'\n',encoding='utf8')
    film=work/'threshold.mp4'
    fc=("[1:v]scale=1920:1080,format=gbrp,tpad=start=108:stop=468[p];"
        "[0:v]format=gbrp[b];[b][p]blend=all_mode=screen:enable='between(n,108,252)',"
        "format=yuv420p,setsar=1,setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709[v]")
    ff('-filter_complex_threads',3,'-threads',3,'-f','concat','-safe',0,'-i',index,
       '-i',work/'grit.mp4','-i',OUT,'-filter_complex',fc,'-map','[v]','-map','2:a',
       '-af','atrim=end=30','-c:a','aac','-b:a','192k','-c:v','libx264','-crf',17,'-preset','fast',
       '-threads',5,'-maxrate','5900k','-bufsize','8200k','-g',48,'-metadata','comment='+CREDIT,'-movflags','+faststart',film)
    check(film,720)
    shutil.copyfile(film,pub/'intro.mp4')
    portrait()
    proofs()

def portrait():
    x='60'
    for end,_,_,_,_,pos in reversed(CUTS[:-1]):
        x=f'if(lt(n,{end}),{pos},{x})'
    mobile=work/'portrait-final.mp4'
    ff('-threads',3,'-i',pub/'intro.mp4','-vf',f"crop=1080:1080:'(iw-ow)*({x})/100':0,scale=960:960:flags=lanczos",
       '-c:v','libx264','-preset','fast','-crf',18,'-threads',4,'-maxrate','2150k','-bufsize','2500k',
       '-g',48,'-c:a','copy','-movflags','+faststart',mobile)
    check(mobile,720,(960,960))
    shutil.copyfile(mobile,pub/'intro-portrait.mp4')

def proofs():
    film=pub/'intro.mp4'
    for m in ('intro','intro-portrait'):
        ff('-ss',.63,'-i',pub/(m+'.mp4'),'-frames:v',1,'-q:v',2,pub/(m+'.jpg'))
    for sec,name in [(11.78,'harbor'),(25.1,'han')]:
        ff('-ss',sec,'-i',film,'-frames:v',1,'-vf','scale=1280:-2','-q:v',2,art/(name+'.jpg'))
    ff('-i',film,'-vf','fps=1,scale=300:168,tile=5x6','-frames:v',1,'-q:v',2,work/'intro-proof.jpg')
    ff('-i',film,'-t',10,'-c:v','copy','-af','afade=t=out:st=9.6:d=0.4','-c:a','aac','-b:a','160k','-movflags','+faststart',art/'opening-10s.mp4')

if __name__=='__main__':
    render()
