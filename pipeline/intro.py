"""30s title prologue, 24 fps. Run python -m pipeline.intro in the checkout.
Requires Pillow, NumPy, opencv-python-headless, ffmpeg and ffprobe. If using
the private Windows render cache, first point PYTHONPATH at artifacts/director/work.
Keep the previous master as work/old-gate.mp4 for a before/after proof.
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
 (150,'history/hands',26/24,'crop=468:264:0:56',ARCH,51),
 (228,'reenactment/embers',7/24,'',"hue=s='min(.82,.07+.41*t)',eq=contrast=1.055",51),
 # Counter the lateral drift of the load and land its corner on the next grid.
 (325,'reenactment/embers',92/24,"crop=1160:652:'438+224*(1-cos(PI*n/96))/2':6",STEEL,50),
 (400,'reenactment/embers',8.40,'crop=1760:990:80:58',STEEL,50),
 # Reflection plate only. No full-disc image appears in the final shot.
 (481,'reenactment/wafer',1.59,'crop=1456:820:224:120',
     'eq=saturation=.31:gamma=.80:contrast=1.06,colorbalance=rh=.04:gh=-.012:bh=-.095:bm=.037',50),
 (546,'reenactment/embers',294/24,'',STEEL,50),
 (720,'urban/37522118',1.47,'',NIGHT,50)
]
CREDIT=('1950 Seoul | U.S. Army Signal Corps, 111-ADC-8403. Courtesy: National Archives and Records Administration. '
        'Runway AI interpretations: steel, port, container grid, wafer light and intersection. Dust, die artwork and road lights: composited. '
        'Seoul at twilight: Jueon Kim / Pexels License https://www.pexels.com/license/. '
        'Original music and sound design: Sound. Edited for databrew.')

def motes():
    """An optical bridge across three cuts. Ash retains inertia and warms in flight."""
    rng=random.Random(1950)
    grains=[]
    for burst,n in [(116,155),(143,310),(171,90),(215,105)]:
        for _ in range(n):
            spark=burst>=171
            size=rng.choices([0,1,2],[.71,.23,.06])[0]
            grains.append((burst+rng.uniform(0,12),rng.uniform(40,80),
              rng.gauss(500,57 if not spark else 27),rng.gauss(477 if not spark else 508,30 if not spark else 16),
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
            # Four sparks travel to the measured crowns of the four lamps.
            # The light array is carried by the port plate after the cut.
            if 218<=frame<=231:
                u=min(1,(frame-218)/9)
                intensity=u*u*min(1,(232-frame)/5)
                for x1,y1 in [(576,391),(592,387),(613,387),(629,391)]:
                    x=x1-84*(1-u)**2
                    y=y1+100*(1-u)**2
                    if frame<228:
                        draw[0].line([x-15*(1-u),y+15*(1-u),x,y],(255,185,100),2)
                    for channel,radius,power in [(0,4,1.0),(1,6,.42),(2,13,.25)]:
                        color=tuple(round(power*intensity*c) for c in [255,214,159])
                        draw[channel].ellipse((x-radius,y-radius,x+radius,y+radius),fill=color)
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
    from .match_cut import grid, chip, crane, city, contact_sheet
    if not reuse:
        mix()
        motes()
    prev=0
    playlist=[]
    sources=[]
    for j,(end,name,start,gate,grade,pos) in enumerate(CUTS):
        cut=work/('river.mp4' if j==8 else f'focus-{j}.mp4' if j in (2,3,4) else f'time-{j}.mp4')
        print(prev,end,name,flush=True)
        if not reuse or not cut.exists():
            filters=['fps=24',gate,'scale=1920:1080:flags=lanczos',grade,'setsar=1','format=yuv420p',
                'setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709']
            ff('-threads',3,'-ss',start,'-i',work/(name+'.mp4'),'-vf',','.join(filter(None,filters)),
               '-map_metadata',-1,'-an','-frames:v',end-prev,'-c:v','libx264','-threads',3,
               '-crf',13,'-preset','ultrafast','-video_track_timescale',24000,cut)
        check(cut,end-prev)
        sources.append((cut,end-prev))
        prev=end
    for j,(cut,count) in enumerate(sources):
        if j in (4,5,6,7,8):
            cut=work/f'axis-{j}.mp4'
            if not reuse or not cut.exists():
                if j>=7:
                    city(j)
                else:
                    {4:crane,5:grid,6:chip}[j]()
            check(cut,count)
        playlist.append(f"file '{cut.name}'")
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
    contact_sheet(film)

def portrait():
    x=str(CUTS[-1][-1])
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
        ff('-ss',29,'-i',pub/(m+'.mp4'),'-vf','select=eq(n\\,23)','-frames:v',1,'-q:v',1,pub/(m+'-last.jpg'))
    for sec,name in [(11.78,'harbor'),(25.1,'han')]:
        ff('-ss',sec,'-i',film,'-frames:v',1,'-vf','scale=1280:-2','-q:v',2,art/(name+'.jpg'))
    ff('-i',film,'-vf','fps=1,scale=300:168,tile=5x6','-frames:v',1,'-q:v',2,work/'intro-proof.jpg')
    ff('-i',film,'-t',10,'-c:v','copy','-af','afade=t=out:st=9.6:d=0.4','-c:a','aac','-b:a','160k','-movflags','+faststart',art/'opening-10s.mp4')

if __name__=='__main__':
    render()
