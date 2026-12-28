"""Match a crane load to the rectified stacks, die array and road.
Source frame 0 of time-7 defines the principal point and the copper artwork.
The plate is a moving reflection map, never a still or a full-disc shot.
"""
import json
import subprocess as sp
from contextlib import contextmanager

import cv2 as cv
import numpy as np

from .score import work, art

cv.setNumThreads(3)
W,H = 1920,1080
CX,CY = 954,480
# Off-screen die rows allow for a continuous macro move, without an edge.
MX,MY = 384,220
L,R = W+2*MX,H+2*MY
DX,DY = 336,192
GRID = .75
XX,YY = np.meshgrid(np.arange(W,dtype='f'),np.arange(H,dtype='f'))


@contextmanager
def encoder(file):
    cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-s','1920x1080','-pix_fmt','bgr24',
         '-r','24','-i','-','-an','-vf','scale=out_color_matrix=bt709,format=yuv420p',
         '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
         '-c:v','libx264','-threads','3','-preset','ultrafast','-crf','13',
         '-video_track_timescale','24000',str(file)]
    with sp.Popen(cmd,stdin=sp.PIPE) as p:
        yield lambda im:p.stdin.write(np.ascontiguousarray(im).data)
    if p.returncode:
        raise RuntimeError('match plate encode failed')


def take(n,frame=0):
    c=cv.VideoCapture(str(work/f'time-{n}.mp4'))
    if frame:
        c.set(cv.CAP_PROP_POS_FRAMES,frame)
    ok,im=c.read()
    c.release()
    assert ok
    return im


def ease(p):
    p=np.clip(p,0.,1.)
    return p*p*(3-2*p)


def yard(frame,i):
    # Reverse the original push. A time-dependent projective calibration was
    # fit to the centres of the yellow corner castings, not the container tops.
    n=74-i
    tx=[0,7,14,21,28,35,42,49,56,63,70,74]
    def pose(seq):
        return float(np.interp(n,tx,seq))
    px=pose([129.96,133.59,137.36,141.32,145.47,149.85,154.42,159.56,164.8,170.56,176.71,180.37])
    py=pose([65.65,68.2,70.65,73.5,76.36,79.38,82.6,86.1,89.8,93.44,97.15,99.7])
    x=pose([961.30,960.51,960.36,960.06,959.84,959.58,959.05,959.18,959.02,959.49,959.57,959.84])
    y=pose([408.5,409.5,409,408.5,408.5,408,407,407.5,408.5,408.5,409,408])
    kx=.0003848-.000000754*n
    ky=.000401-.00000104*n
    p=i/74
    t=float(ease(p))
    # The first load occupies [992..1412] x [511..658] on both sides of cut 325.
    sx=450*(1-t)+DX*GRID*t
    sy=198*(1-t)+DY*GRID*t
    ax=977*(1-t)+CX*t+35*p*(1-p)**3
    ay=486*(1-t)+CY*t-165*p*(1-p)**3
    z=(YY-ay)*(py/sy)
    sy_map=z/(1-ky*z)
    # Lens breathing at the tail differs slightly from a pinhole projection.
    # Correct with observed centres of the final seven aisles in the plate.
    if i>36:
        rows=np.arange(-3,4)
        delta=[229,284,344,409,473,542,616]-(408.5+rows*65.65/(1-.000401*rows*65.65))
        offsets=np.interp((YY[:,0]-ay)/sy,rows,delta)
        sy_map+=(offsets*float(ease((i-36)/38))).astype('f')[:,None]
    sx_map=x+(XX-ax)*(px/sx)*(1+kx*sy_map)
    sampled=cv.remap(frame,sx_map,sy_map+y,cv.INTER_CUBIC,borderMode=cv.BORDER_REFLECT_101)
    if i<32:
        # Local amber light reflects off the same corner as the suspended box.
        dx=(XX-ax)/sx
        dy=(YY-ay)/sy
        glow=np.exp(-((dx-.06)**2*7+(dy-.85)**2*4))*(1-ease(i/31))
        mask=((dx>.042)&(dx<.95)&(dy>.115)&(dy<.885)).astype('f')
        light=glow*(.18+.82*cv.GaussianBlur(mask,(13,13),3))
        sampled=cv.add(sampled,cv.merge([(light*c).astype('uint8') for c in [36,109,190]]))
    return sampled


def grid():
    cmd=['ffmpeg','-v','error','-threads','3','-i',str(work/'time-5.mp4'),'-vf','reverse',
         '-f','rawvideo','-pix_fmt','bgr24','-threads','3','-']
    with sp.Popen(cmd,stdout=sp.PIPE) as stream, encoder(work/'axis-5.mp4') as write:
        for i in range(75):
            im=np.frombuffer(stream.stdout.read(W*H*3),np.uint8).reshape(H,W,3)
            out=yard(im,i)
            write(out)
    if stream.returncode:
        raise RuntimeError('could not read yard')


def substrate():
    """Etch repeated die artwork, using the measured casting pitch."""
    rng=np.random.default_rng(111)
    tile=np.full((DY,DX,3),(13,9,6),np.uint8)
    def box(x,y,w,h,c,b=-1):
        cv.rectangle(tile,(x,y),(x+w-1,y+h-1),c,b)
    box(11,22,314,149,(31,29,23))
    box(12,23,312,147,(70,64,51),1)
    box(15,26,306,141,(52,45,41),1)
    # Parallel memory banks and staggered contacts. Keep the alleys between
    # adjacent dies as dark as the negative space in the container plate.
    for x,y,w,h in [(21,32,65,79),(95,32,40,79),(144,32,78,54),
                    (231,32,84,54),(229,95,86,65),(136,120,82,40),
                    (21,120,105,40),(144,94,73,17)]:
        box(x-1,y-1,w+2,h+2,(73,60,43),1)
        box(x,y,w,h,(27,20,12))
        step=int(rng.choice([3,4,6]))
        for a in range(x+3,x+w-5,step):
            b=int(rng.uniform(58,126))
            box(a,y+3,step-1,h-6,(b,int(b*.83),int(b*.58)))
        for a in range(y+9,y+h-1,13):
            box(x+1,a,w-2,2,(45,39,24))
            box(x+1,a,w-2,1,(83,73,54))
        for _ in range(22):
            a,b=int(rng.integers(x+1,x+w-4)),int(rng.integers(y+1,y+h-3))
            box(a,b,int(rng.integers(1,5)),2,(74,90,103))
    for a in range(24,320,12):
        for b in (13,174):
            box(a,b,6,5,(36,42,58))
            box(a,b,5,1,(63,81,101))
    for x in [0,333]:
        box(x,0,3,192,(19,31,52))
        for y in [21,165]:
            box(x,y,3,7,(119,178,216))
    # Lithography microrelief. Individual tiles have slightly different colour.
    out=np.tile(tile,(10,10,1))[68:68+R,6:6+L].copy()
    # Scribe key, metallization variation and the nonuniform street-level
    # lighting underneath the chip are all registered to the future cut.
    city=cv.copyMakeBorder(take(7),MY,MY,MX,MX,cv.BORDER_REFLECT)
    values=cv.resize(city,(L//16,R//16),interpolation=cv.INTER_AREA)
    values=cv.resize(cv.GaussianBlur(values,(3,3),.9),(L,R))
    out=cv.multiply(out,np.clip(.67+.009*values.astype('f'),.7,1.46),dtype=cv.CV_8U)
    noise=rng.normal(0,4,out.shape[:2]).astype('f')
    return cv.add(out,cv.merge([noise]*3),dtype=cv.CV_8U)


def buses():
    """Derive a metallization mask from the street plate.
    Control points in native frame 481 pixels. The four ramps are different.
    """
    bus=np.zeros((R,L,3),np.uint8)
    mask=np.zeros((R,L),np.uint8)
    def path(points,c,width,layer=bus):
        pts=np.rint(np.asarray(points)+[MX,MY]).astype(np.int32)
        cv.polylines(layer,[pts],False,c,width,cv.LINE_AA)
    ramps=[[(898,64),(886,243),(737,402),(539,417)],
           [(1010,64),(1026,245),(1162,398),(1370,418)],
           [(898,880),(861,684),(740,561),(513,542)],
           [(1012,880),(1043,688),(1163,562),(1380,543)]]
    t=np.linspace(0,1,150)[:,None]
    for i,(a,b,c,d) in enumerate(np.array(ramps)):
        pts=(1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
        path(pts,255,61,mask)
        path(pts,(22,19,16),60)
        for w,col in [(48,(70,55,41)),(46,(25,19,15)),(25,(43,38,30)),
                      (19,(68,91,125)),(16,(40,34,29)),(4,(48,59,75))]:
            path(pts,col,w)
        for j in range(0,len(pts)-4,10):
            path(pts[j:j+3],(103,116,144),1)
    # Copper buses take the exact lane widths of the crossing, including the
    # two tracks in the median. Lower traces run beneath the horizontal layer.
    for axis in [0,1]:
        def track(off,w,col,layer=bus):
            pts=[(CX+off,-MY),(CX+off,H+MY)] if not axis else [(-MX,CY+off-3),(W+MX,CY+off+3)]
            path(pts,col,w,layer)
        track(0,147 if axis else 128,255,mask)
        track(0,147 if axis else 128,(15,13,9))
        for sign in (-1,1):
            for k in [12,33,54]:
                track(sign*k,18,(61,51,38))
                track(sign*k,15,(39,34,26))
                track(sign*k,12,(50,48,48))
                track(sign*k,7,(45,40,34))
                track(sign*k,1,(58,49,38))
            for k in [3,65]:
                track(sign*k,1,(90,113,151))
            for k in [22,44]:
                track(sign*k,1,(90,100,120))
        for xy in range(-102,2096,11):
            x,y=(CX,xy) if not axis else (xy,CY)
            if axis:
                path([(x,y-6),(x+3,y-6)],(74,92,118),1)
            else:
                path([(x+6,y),(x+6,y+3)],(74,92,118),1)
    for y in (345,379,577):
        for x in range(900,1010,6):
            if not 944<x<963:
                path([(x,y),(x,y+22)],(128,138,147),2)
    for y in range(420,544,5):
        if not 470<y<487:
            path([(1221,y),(1246,y)],(112,133,150),2)
    # Vertical contacts sit on the actual luminaires of the outgoing shot.
    lights=np.zeros_like(mask)
    for x,y in [(60,372),(253,372),(456,372),(808,372),(1106,375),(1613,385),
                (1813,387),(61,551),(261,552),(448,549),(792,544),(1110,547),
                (1610,556),(1805,557),(878,134),(1035,135),(854,960),(1043,960),
                (866,277),(1030,279),(868,656),(1038,675)]:
        cv.circle(lights,(x+MX,y+MY),6,255,-1,cv.LINE_AA)
        cv.circle(lights,(x+MX,y+MY),15,40,3,cv.LINE_AA)
    small=cv.resize(lights,(L//4,R//4),interpolation=cv.INTER_AREA)
    glow=cv.resize(cv.GaussianBlur(small,(0,0),8),(L,R)).astype('f')
    emission=cv.merge([cv.addWeighted(lights,.79,glow,5.5*c,0,dtype=cv.CV_8U)
                       for c in (.4,.79,1.17)])
    return bus,mask,emission


def lithography(samples=None):
    die=substrate()
    copper,route,emission=buses()
    # Directional plating on the two tracks. A local propagating front replaces
    # the silicon under the metal; neither neighbour shot is ever crossfaded.
    x,y=np.meshgrid(np.arange(L,dtype='f')-(CX+MX),np.arange(R,dtype='f')-(CY+MY))
    wave=np.minimum(np.abs(x)*.055+np.abs(y),np.abs(y)*.067+np.abs(x))
    wave=np.minimum(wave,123+np.hypot(abs(x)-179,abs(y)-169)*.73)
    timing=np.maximum(0,wave)+np.sin(.8*x)*.6
    # Directional halation, with light from the Runway wafer at the angle of
    # the etch. Only samples inside the die region contribute to the light.
    cap=cv.VideoCapture(str(work/'time-6.mp4'))
    sm=XX[::4,::4]
    sn=YY[::4,::4]
    shade=1-.30*((sm-CX)/1150)**2-.19*((sn-CY)/700)**2
    for j in range(81):
        ok,wafer=cap.read()
        assert ok
        if samples is not None and j not in samples:
            continue
        t=j/80
        # Zero initial velocity after the pullback. A small vertical drift
        # on the exit anticipates the drone movement of the junction plate.
        zoom=GRID+(1-GRID)*float(ease(t))
        p=np.float32([[zoom,0,CX-(CX+MX)*zoom],
                     [0,zoom,CY-(CY+MY)*zoom+23*t**6*(t-1)]])
        cutoff=(j-15)*5.2
        frame=die.copy()
        if cutoff>0:
            present=timing<cutoff
            cv.copyTo(copper,cv.bitwise_and(route,present.astype('uint8')),frame)
            tail=(np.abs(timing-cutoff)<1.8)&(route>0)
            frame[tail]=(72,116,162)
            # A narrow current runs along both metal buses and hands off
            # to the moving headlights. No animated part remains in the cut.
            if 31<j<79:
                for sign in [-1,1]:
                    travel=(j-32)*48
                    a=int(CX+MX+sign*(travel-1030))
                    b=int(CY+MY+sign*15)
                    if 0<a<L:
                        cv.line(frame,(a,b),(a+sign*34,b),(116,193,246),4,cv.LINE_AA)
                        cv.line(frame,(a,b),(a+sign*24,b),(225,241,255),2,cv.LINE_AA)
        base=cv.warpAffine(frame,p,(W,H),flags=cv.INTER_LINEAR)
        # Real time-varying die reflections modulate roughness, with a moving
        # tungsten key, a cool bounce and a short bright grazing highlight.
        field=cv.resize(wafer[260:597,596:1324],(480,270),interpolation=cv.INTER_AREA)
        refl=cv.GaussianBlur(field,(0,0),3)
        key=sm+.34*(sn-CY)-(2450-51*j)
        soft=np.exp(-(key/244)**2)
        narrow=np.exp(-(key/52)**2)
        late=float(ease((j-49)/29))
        plates=[]
        for k,(a,b,c) in enumerate([(.95,.51,.53),(.98,.94,1.06),(.95,1.6,1.85)]):
            gain=(a+.12*(refl[:,:,k].astype('f')-27)/34+b*soft+c*narrow)*shade
            if late:
                gain*=1-.43*late*(1-np.exp(-(abs(sm-CX)/206)**2))*(1-np.exp(-(abs(sn-CY)/164)**2))
            plates.append(gain)
        shade_rgb=cv.resize(cv.merge(plates),(W,H),interpolation=cv.INTER_LINEAR)
        out=cv.multiply(base,shade_rgb,dtype=cv.CV_8U)
        if j>41:
            lamp=cv.warpAffine(emission,p,(W,H))
            out=cv.addWeighted(out,1.,lamp,float(ease((j-41)/28)),0)
        out=cv.GaussianBlur(out,(3,3),.62)
        yield j,out
    cap.release()


def chip():
    with encoder(work/'axis-6.mp4') as write:
        for j,fr in lithography():
            write(fr)


def crane():
    """Track the AI crane plate and remove the illegible generated sign."""
    cap=cv.VideoCapture(str(work/'focus-4.mp4'))
    x,y=360,925
    with encoder(work/'axis-4.mp4') as write:
        for n in range(97):
            ok,im=cap.read()
            assert ok
            gray=cv.cvtColor(im,cv.COLOR_BGR2GRAY)
            if n==0:
                template=gray[y:y+55,x:x+170].copy()
            x0,y0=max(0,x-20),y-24
            roi=gray[y0:y+70,x0:x+190]
            score=cv.matchTemplate(roi,template,cv.TM_CCOEFF_NORMED)
            _,_,_,(u,v)=cv.minMaxLoc(score)
            x,y=x0+u,y0+v
            template=gray[y:y+55,x:x+170].copy()
            crop=im[y-3:y+57,x:x+180]
            crop[:]=cv.resize(crop[:,:2],(180,60),interpolation=cv.INTER_LINEAR)
            write(im)
    cap.release()


# Cut 545/546. Street deck in the projected view and the two parapets of
# Jueon Kim's bridge converge on the same vanishing point. Coordinates refer
# to the first moving bridge frame, not the final wider title composition.
LAMPS=[(879,452,54),(1214,406,54),(1556,347,44),(1729,323,42),(1874,301,42)]
BASE=2.76
LENS=(230,526)
BRIDGE_LEFT=(785.,1132.)
BRIDGE_RIGHT=(407.,568.)


def project(n):
    """Return the forward projection of the elevated roadway at frame n.
    Interpolate in the camera (focal length, yaw and pitch), not pixels.
    """
    p=float(ease((n-12)/52))
    center=480+45*n/64
    s=(BRIDGE_RIGHT[0]-BRIDGE_LEFT[0])/W
    b=(BRIDGE_RIGHT[1]-BRIDGE_LEFT[1])/W
    # At the handoff the 148px deck is 347px near and 161px far.
    width=148+p*(BRIDGE_LEFT[1]-BRIDGE_LEFT[0]-148)
    dw=p*(b-s)
    middle=center+p*(sum(BRIDGE_LEFT)/2-center)
    slope=p*(s+b)/2
    f=148+8*p
    x0=940-40*p
    u0=940-80*p
    # Inverse planar homography. Both visible limits are outside the gate.
    inv=np.array([[u0*dw+f,0,u0*width-x0*f],
                  [center*dw-148*slope,148,center*width-148*middle],
                  [dw,0,width]],float)
    return np.linalg.inv(inv),p


def lift(fr,n):
    """Pitch up to the road deck. Headlight trails are accelerated here
    to meet the time-lapse traffic on the incoming bridge shot.
    """
    mat,p=project(n)
    if p==0:
        return fr
    out=cv.warpPerspective(fr,mat,(W,H),flags=cv.INTER_CUBIC,borderMode=cv.BORDER_REFLECT_101)
    relative=mat@np.linalg.inv(project(64)[0])
    def anchor(x,y):
        a,b,z=relative@[x,y,1]
        return (round(a/z),round(b/z))
    lit=np.zeros_like(out)
    for x,y,neck in LAMPS:
        footX=x-neck
        footY=BRIDGE_LEFT[0]+(BRIDGE_RIGHT[0]-BRIDGE_LEFT[0])*footX/W-14
        base=anchor(footX,footY)
        elbow=anchor(footX,footY+(y-footY)*p)
        bulb=anchor(x,footY+(y-footY)*p)
        if p>.01:
            cv.polylines(out,[np.int32([base,elbow,bulb])],False,(13,11,9),max(1,round(p*4)),cv.LINE_AA)
            cv.circle(lit,bulb,round(1+p*5),tuple(c*p for c in (206,241,255)),-1,cv.LINE_AA)
    # The vanishing point sets both lamp size and velocity along the deck.
    # One pair per carriageway is enough to lead the eye into live traffic.
    for x,y,velocity in [(568,782,-115),(730,733,-96),(1416,563,-83),(1627,490,-69),
                         (146,1014,114),(1640,621,82),(1875,550,76)]:
        t=(n-64)*(1-.55*(1-p))-.5
        x1=x+velocity*t
        if x1<-100 or x1>2100:
            continue
        y1=y-(x1-x)*(.235 if velocity<0 else .28)
        color=(202,237,249) if velocity<0 else (41,53,227)
        for dist in [-4,4]:
            a=anchor(x1,y1+dist)
            z=anchor(x1-velocity*.4,y1+dist+velocity*.105)
            cv.line(lit,a,z,color,4,cv.LINE_AA)
    # Broad, cool reflection above the viaduct, lit by the opening sky.
    sky=(1-ease((YY[::4,::4]+.19*XX[::4,::4]-553)/230))*p**3
    mist=cv.resize(cv.merge([sky*39,sky*33,sky*28]),(W,H))
    out=cv.addWeighted(out,1-.22*p,mist,1,0,dtype=cv.CV_8U)
    lit=cv.GaussianBlur(lit,(7,7),1.3)
    halo=cv.resize(cv.GaussianBlur(cv.resize(lit,(480,270)),(0,0),3),(W,H))
    return cv.add(out,cv.addWeighted(lit,1.1,halo,.65,0))


def han(fr,n):
    """Release the near bridge gate to expose the entire moving river shot.
    The native lamps switch on at 25.5s. The last frame is still a city.
    """
    t=float(ease(n/65))
    # Interpolate the camera frustum so no blank edge enters the gate.
    zoom=1/(1/BASE+(1-1/BASE)*t)
    x,y=LENS
    if t<1:
        mat=np.array([[zoom,0,-x*(1-t)*zoom],[0,zoom,-y*(1-t)*zoom]],float)
        fr=cv.warpAffine(fr,mat,(W,H),flags=cv.INTER_CUBIC,borderMode=cv.BORDER_REPLICATE)
    # Graduated optical ND over the sky. Hold highlights on the bridge.
    # The title itself is drawn by the page, not burned into the video.
    y=np.arange(H,dtype='f')
    horizon=(463-526*(1-t))*zoom
    grade=1-.30*(1-ease((y-horizon+126)/155))
    gain=np.repeat(grade.astype('f')[:,None],W,axis=1)
    return cv.multiply(fr,cv.merge([gain,gain,gain]),dtype=cv.CV_8U)


def city(index):
    cap=cv.VideoCapture(str(work/('time-7.mp4' if index==7 else 'river.mp4')))
    with encoder(work/f'axis-{index}.mp4') as write:
        for n in range(65 if index==7 else 174):
            ok,frame=cap.read()
            assert ok
            write(lift(frame,n) if index==7 else han(frame,n))
    cap.release()


def contact_sheet(film):
    """Inspect encoded frames, not raw buffers sent to the encoder."""
    cuts=[72,111,150,228,325,400,481,546]
    frames=[i for cut in cuts for i in (cut-1,cut)]+[610,611,719]
    def extract(path):
        cap=cv.VideoCapture(str(path))
        selected={}
        for n in range(max(frames)+1):
            assert cap.grab(),(path,n)
            if n in frames:
                ok,selected[n]=cap.retrieve()
                assert ok
        cap.release()
        return selected
    archive=work/'old-gate.mp4'
    clips=[('NEW',extract(film))]
    if archive.exists():
        clips.insert(0,('OLD',extract(archive)))
    rows=[]
    for cut in cuts:
        cells=[]
        for version,shots in clips:
            for n in [cut-1,cut]:
                hdr=np.full((29,480,3),18,np.uint8)
                color=(167,164,157) if version=='OLD' else (129,188,235)
                cv.putText(hdr,f'{version}   /   {n:03d}    {n/24:5.2f} s',
                           (9,20),cv.FONT_HERSHEY_DUPLEX,.47,color,1,cv.LINE_AA)
                cells.append(np.vstack((hdr,cv.resize(shots[n],(480,270),interpolation=cv.INTER_AREA))))
        rows.append(np.hstack(cells))
    cv.imwrite(str(art/'intro-match.jpg'),np.vstack(rows),[cv.IMWRITE_JPEG_QUALITY,94])
    shots=clips[-1][1]
    # Include the light coming on in the native river footage and the exact
    # last exposure delivered to the live title. No text is burned into it.
    contact=[]
    for a,b in [(545,546),(610,611),(546,719)]:
        contact.append(cv.resize(np.hstack([shots[a],shots[b]]),(1600,450),interpolation=cv.INTER_AREA))
    cv.imwrite(str(art/'intro-river.jpg'),np.vstack(contact),[cv.IMWRITE_JPEG_QUALITY,94])

    def strongest(profile,guess,span):
        a,b=guess-span,guess+span+1
        return int(a+np.argmax(profile[a:b]))

    def midpoint(im):
        # Median boundaries of the two carriageways on each plate. Sample
        # far from the crossing, using the pair of copper/paint lines.
        gray=cv.cvtColor(im,cv.COLOR_BGR2GRAY).astype('f')
        cols=gray[:240,:].mean(axis=0)
        rows=gray[:,200:500].mean(axis=1)
        left,right=strongest(cols,CX-6,5),strongest(cols,CX+6,5)
        top,bot=strongest(rows,CY-5,3),strongest(rows,CY+3,3)
        return [(left+right)/2,(top+bot)/2]

    def grid_centres(im):
        b,g,r=cv.split(im.astype('f'))
        copper=(r-b).mean(0)
        centers=[strongest(copper,CX+offset*252,10) for offset in range(-3,4)]
        # The common dark lane is bounded by two rows with horizontal edges.
        gray=(b+g+r)/3
        y=gray[:,380:1520].mean(axis=1)
        rows=[]
        for i in range(-3,4):
            cy=CY+i*144
            p=y[cy-21:cy+22]
            dark=(p<.44*p.max())
            center=int(np.argmin(abs(np.where(dark)[0]-21)))
            bins=np.where(dark)[0]
            lo=hi=center
            while lo and bins[lo]-bins[lo-1]==1:
                lo-=1
            while hi+1<len(bins) and bins[hi+1]-bins[hi]==1:
                hi+=1
            rows.append(cy-21+int((bins[lo]+bins[hi])/2))
        return {'x':centers,'y':rows}

    def lamps(im,positions=((1152,782),(1184,774),(1226,774),(1258,782))):
        gray=cv.cvtColor(im,cv.COLOR_BGR2GRAY).astype('f')
        lamps=[]
        for gx,gy in positions:
            patch=gray[gy-19:gy+20,gx-15:gx+16]
            points=np.argwhere(patch>.84*patch.max())
            y,x=points.mean(axis=0)
            lamps.append([round(float(gx+x-15),1),round(float(gy+y-19),1)])
        return lamps

    def contact(im):
        patch=im[890:1080,810:1220].mean(axis=2)
        row,col=np.argwhere(patch>.9*patch.max()).mean(axis=0)
        return [round(810+float(col),1),round(890+float(row),1)]

    def lit_corner(im):
        b,g,r=cv.split(im.astype('f'))
        glow=cv.GaussianBlur(r-b,(25,25),7)[560:664,1002:1144]
        row,col=np.unravel_index(np.argmax(glow),glow.shape)
        return [1002+int(col),560+int(row)]

    data={
        'format':'Full-HD, pixel coordinates from top left; zero-based frames at 24 fps',
        'method':('Local bright area of the struck brick and steel. Local luminance peaks of sparks and bulbs. '
                  'Warmest point at the corner of the suspended cargo and corresponding container. '
                  'Red minus blue peaks of vertical grid lines and low-luminance troughs of corresponding horizontal alleys. '
                  'Opposing median edges on each side of the crossing, sampled in x=200:500 and y=0:240.'),
        'impact_area':{n:contact(shots[n]) for n in (149,150)},
        'lamps':{n:lamps(shots[n]) for n in (227,228)},
        'lit_corner':{n:lit_corner(shots[n]) for n in (324,325)},
        'pitch':{n:grid_centres(shots[n]) for n in (399,400)},
        'median':{n:midpoint(shots[n]) for n in (480,481)},
        'bridge_lamps':{n:lamps(shots[n],[(x,y) for x,y,_ in LAMPS]) for n in (545,546)},
        'river_green_mean':{n:round(float(shots[n][700:750,1130:1300,1].mean()),1) for n in (610,611,719)},
        'graph_start_lamp':lamps(shots[719],[(1001,625)])[0]
    }
    (art/'intro-match.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
