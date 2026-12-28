"""Motion-only opening. Run python -m pipeline.intro from the repository root.

Provenance and source preparation: docs/intro.md, history.md and industry.md.
Frame ranges are half-open. All camera movement comes from the footage.
"""
from pathlib import Path
import subprocess as sp
import json
import shutil

from .score import art, work, pub, ff, master


BW = 'eq=saturation=0:contrast=1.115:brightness=-0.008'
ARCHIVE = 'crop=632:356:10:'
HLG = ('zscale=transfer=linear:npl=140,format=gbrpf32le,zscale=primaries=bt709,'
       'tonemap=tonemap=mobius:param=0.28:desat=1.5,'
       'zscale=transfer=bt709:matrix=bt709:range=limited,format=yuv420p')
# File, exclusive out frame on the timeline, in seconds on the local source,
# speed, fixed gate (for the original film aperture), colour and exposure.
CUTS = [
    ('history/ruins', 60, 0.50, 1, ARCHIVE + '62', BW),
    ('history/salvage', 98, 0.90, 1, ARCHIVE + '30', BW),
    ('history/hands', 130, 2.63, 1, ARCHIVE + '52', BW),
    ('history/bricks', 168, 0.04, 1, 'crop=1424:802:16:8', BW),
    ('reenactment/loom', 250, 0.25, 1, '', "hue=s='min(1,0.09+t*0.9)'"),
    ('industry/furnace', 280, 0.8, 1.5, '', 'eq=saturation=0.86'),
    ('industry/assembly', 320, 0.72, 1.5, '', 'eq=saturation=0.70:brightness=-0.032'),
    ('industry/harbor', 376, 1.08, 1.6, '', 'eq=saturation=0.88:contrast=1.06'),
    ('urban/30605452', 422, 5, 12, 'crop=2752:1548:544:596', 'eq=saturation=0.85:contrast=1.06'),
    ('reenactment/wafer', 500, 0.83, 1, '', 'eq=saturation=0.87'),
    ('urban/37522118', 720, 0, 1, '', HLG + ',fade=t=out:st=4.46:d=4.12,tpad=stop_mode=add:stop_duration=0.7'),
]
SCORE = ('atrim=end=23,asetpts=PTS-STARTPTS,atempo=0.92,apad,atrim=duration=25,'
         'afade=t=out:st=24.98:d=0.02,apad,atrim=duration=30')
CREDIT = ('1950 & 1960 Seoul | U.S. Army Signal Corps, 111-ADC-8403 and 111-LC-44092. '
          'Courtesy: National Archives and Records Administration. '
          'Runway AI reenactments: weaving (7.00–10.42 s), wafer (17.58–20.83 s). '
          'Illustrative industry: Mike Sangma, Engin Altundağ, Glenn Langhorst. '
          'Seoul: Jong Ho CHA, Jueon Kim / Pexels License https://www.pexels.com/license/. '
          'Original score: Sound. Edited for databrew.')


def check(path, expected, size=(1920,1080)):
    info = json.loads(sp.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                         '-show_entries', 'stream=nb_frames,width,height,r_frame_rate', '-of', 'json', path]))
    v = info['streams'][0]
    if (v['width'], v['height'], v['r_frame_rate'], int(v['nb_frames'])) != (*size, '24/1', expected):
        raise RuntimeError((path, v, expected))


def render():
    lines, prev = [], 0
    for name, last, start, speed, gate, grade in CUTS:
        src, cut = work / (name+'.mp4'), work / ('motion-'+Path(name).stem+'.mp4')
        frames = last-prev
        print(prev, last, name, flush=True)
        vf = [f'setpts=(PTS-STARTPTS)/{speed}', 'fps=24', gate, 'scale=1920:1080:flags=lanczos',
              grade, 'setsar=1', 'format=yuv420p',
              'setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709']
        ff('-ss', start, '-threads', 4, '-i', src, '-an', '-map_metadata', -1,
           '-vf', ','.join(filter(None, vf)), '-frames:v', frames,
           '-c:v', 'libx264', '-crf', 12, '-preset', 'ultrafast', '-threads', 3,
           '-video_track_timescale', 24000, cut)
        check(cut, frames)
        prev = last
        lines.append(f"file '{cut.name}'\n")
    index = work/'motion.ffconcat'
    index.write_text(''.join(lines), encoding='utf-8')
    film = work/'motion.mp4'
    ff('-f','concat','-safe',0,'-threads',3,'-i',index,'-i',master(45),
       '-map','0:v','-map','1:a','-af',SCORE,'-c:a','aac','-b:a','160k',
       '-c:v','libx264','-crf',18,'-preset','fast','-maxrate','6000k','-bufsize','9000k',
       '-g',48,'-threads',4,'-pix_fmt','yuv420p','-metadata','comment='+CREDIT,
       '-movflags','+faststart',film)
    check(film,720)
    ff('-xerror','-threads',3,'-i',film,'-f','null','-')
    shutil.copyfile(film, pub/'intro.mp4')
    phone()
    previews()


def phone():
    # Reframe from the full original 4:3 film aperture for the archival cuts.
    # The same fractions are applied twice, here and by object-position in CSS.
    focus = [43,58,50,37,42,63,48,43,50,50,60]
    assert len(focus) == len(CUTS)
    x = str(focus[-1])
    for (_, end, *_), pos in reversed(list(zip(CUTS, focus))[4:-1]):
        x = f'if(lt(n,{end}),{pos},{x})'
    args, vf, prev = [], [], 0
    for i,(name,end,start,speed,_,grade) in enumerate(CUTS[:4]):
        args.extend(['-threads',2,'-ss',start,'-i',work/(name+'.mp4')])
        vf.append(f'[{i}:v]trim=end_frame={end-prev},setpts=PTS-STARTPTS,'
                  f'crop=trunc(ih*0.97/2)*2:trunc(ih*0.97/2)*2:(iw-ow)*{focus[i]/100}:(ih-oh)/2,'
                  f'scale=960:960:flags=lanczos,setsar=1,{grade},format=yuv420p[v{i}]')
        prev = end
    vf.append(f"[4:v]crop=1080:1080:'(iw-ow)*({x})/100':0,trim=start_frame={prev},"
              "setpts=PTS-STARTPTS,scale=960:960,setsar=1,format=yuv420p[v4]")
    vf.append('[v0][v1][v2][v3][v4]concat=n=5:v=1:a=0,fps=24,'
              'setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709[v]')
    mobile = work/'portrait-final.mp4'
    ff('-filter_complex_threads',3,*args,'-threads',3,'-i',pub/'intro.mp4',
       '-filter_complex',';'.join(vf),'-map','[v]','-map','4:a',
       '-c:v','libx264','-preset','fast','-crf',19,'-threads',4,'-maxrate','2050k',
       '-bufsize','2350k','-g',48,'-map_metadata',4,'-c:a','copy','-movflags','+faststart',mobile)
    check(mobile,720,(960,960))
    ff('-xerror','-threads',3,'-i',mobile,'-f','null','-')
    shutil.copyfile(mobile, pub/'intro-portrait.mp4')
    ff('-i',mobile,'-frames:v',1,'-q:v',2,pub/'intro-portrait.jpg')


def previews():
    film = pub/'intro.mp4'
    for t, output, width in [(0,pub/'intro.jpg',1600), (8.18,art/'loom.jpg',1280), (25.08,art/'han.jpg',1280)]:
        ff('-ss',t,'-i',film,'-frames:v',1,'-vf',f'scale={width}:-2','-q:v',2,output)
    ff('-i',film,'-vf','fps=1,scale=300:168,tile=5x6','-frames:v',1,'-q:v',2,work/'intro-proof.jpg')
    short = art/'opening-10s.mp4'
    ff('-threads',3,'-i',film,'-t',10,'-map_metadata',0,'-c:v','libx264','-threads',4,
       '-preset','veryfast','-crf',17,'-af','afade=t=out:st=9.6:d=0.4','-c:a','aac',
       '-b:a','160k','-movflags','+faststart',short)
    check(short,240)


if __name__ == '__main__':
    render()
