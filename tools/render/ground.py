"""Paints the airport ground: concrete slabs, asphalt, rubber, grass and every painted line. 5 px per metre."""
import cairocffi as C, numpy as np, cv2, math, random
from geo import *
K=5; W,H=(X1-X0)*K,600*K; R=random.Random(4); N=np.random.default_rng(4)
def surf(): 
    s=C.ImageSurface(C.FORMAT_ARGB32,W,H); c=C.Context(s); c.translate(-X0*K,300*K); c.scale(K,-K); return s,c
def arr(s): return np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)
def noise(cell,seed=0,oct=3):
    g=np.random.default_rng(seed); o=np.zeros((H//2,W//2),np.float32); a=1;t=0
    for k in range(oct):
        q=max(2,int(cell*K/2/2**k)); n=g.random((H//2//q+3,W//2//q+3),np.float32); o+=a*cv2.resize(n,(W//2,H//2),interpolation=cv2.INTER_CUBIC); t+=a; a*=.55
    return cv2.resize(o/t,(W,H),interpolation=cv2.INTER_LINEAR)
def mask(draw):
    s,c=surf(); c.set_source_rgb(1,1,1); c.set_line_cap(C.LINE_CAP_BUTT); c.set_line_join(C.LINE_JOIN_ROUND); draw(c); return arr(s)[...,3].astype(np.float32)/255
def rrect(c,x0,y0,x1,y1,r):
    c.new_sub_path()
    for cx,cy,a in((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)): c.arc(cx,cy,r,math.radians(a),math.radians(a+90))
    c.close_path()
def line(c,pts,w): c.set_line_width(w); c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.stroke()
def fillet(c,pts,r):   # polyline with round corners
    c.move_to(*pts[0])
    for i in range(1,len(pts)-1):
        p,a,b=np.array(pts[i],float),np.array(pts[i-1],float),np.array(pts[i+1],float); u=(a-p)/np.hypot(*(a-p)); v=(b-p)/np.hypot(*(b-p)); s,e=p+u*r,p+v*r
        c.line_to(*s); k=.5523; c.curve_to(*(s-u*r*k),*(e-v*r*k),*e)
    c.line_to(*pts[-1])
img=np.zeros((H,W,3),np.float32)      # linear-ish RGB, 0..1
def put(m,col,a=1.0):
    global img
    m=(m*a)[...,None]; img+=m*(np.asarray(col,np.float32)-img) if np.ndim(col)==1 else m*(col-img)
n1,n2,n3=noise(60,1),noise(9,2),noise(1.2,3,2)
grass=np.stack([.150+.10*n1+.05*n2,.205+.07*n1+.06*n2,.085+.03*n1+.02*n2],-1)*(.75+.5*n3[...,None]); dry=np.clip((n1-.52)*4,0,1)[...,None]; grass=grass*(1-.45*dry)+np.array([.33,.29,.17],np.float32)*.45*dry
mow=(.94+.12*(((np.arange(H)//(9*K))%2)))[:,None,None]; img[:]=grass*mow
# --- asphalt
asph=(.125+.030*n2+.035*(n3-.5)+.02*n1)[...,None]*np.array([1,1.01,1.03],np.float32)
def taxi(c,w):
    for s in(1,-1):
        line(c,[(XW,s*OUTER),(XE,s*OUTER)],w); line(c,[(XB,s*RWY),(XB,s*60)],w)
    line(c,[(XW,-RWY),(XW,RWY)],w); line(c,[(XB,-120),(XB,120)],w); line(c,[(XE,-RWY),(XE,RWY)],w)
sh=mask(lambda c:taxi(c,38)); put(sh,asph*.78+.03)
put(mask(lambda c:[line(c,[(-735,s*RWY),(735,s*RWY)],62) for s in(1,-1)]),asph*.80+.028)
put(mask(lambda c:taxi(c,25)),asph*1.18)
def corners(c):   # inner curves where taxiways meet
    r=26
    for x,ys in((XW,(RWY-RW,OUTER+12,-OUTER-12,-RWY+RW)),(XE,(RWY-RW,OUTER+12,-OUTER-12,-RWY+RW)),(XB,(RWY-RW,-RWY+RW))):
        for y in ys:
            for sx in(1,-1):
                for sy in(1,-1):
                    if (abs(y)==RWY-RW and sy*y>0) or (abs(y)==OUTER+12 and (sy*y<0 or sx!=(1 if x==XW else -1))): continue
                    X=x+sx*12.5; c.move_to(X,y); c.line_to(X+sx*r,y); c.curve_to(X+sx*r*.45,y,X,y+sy*r*.45,X,y+sy*r); c.close_path(); c.fill()
put(mask(corners),asph*1.18)
rw=asph*np.array([.92,.93,.96],np.float32)*(.93+.14*noise(26,8)[...,None]); put(mask(lambda c:[line(c,[(-720,s*RWY),(720,s*RWY)],45) for s in(1,-1)]),rw)
# --- concrete apron, slab by slab
slab=7.2; gx,gy=int(W/K/slab)+2,int(H/K/slab)+2; t=N.normal(0,1,(gy,gx)).astype(np.float32); q=int(slab*K); tone=np.kron(t,np.ones((q,q),np.float32))[:H,:W]
conc=(.350+.010*tone+.05*(n1-.5)+.035*(n2-.5)+.03*(n3-.5))[...,None]*np.array([1.03,1.0,.94],np.float32)
def apron(c): rrect(c,-330,-146,346,146,14); c.fill(); rrect(c,XB-14,-122,-300,122,16); c.fill()
ap=mask(apron); put(ap,conc)
joint=np.zeros((H,W),np.float32); joint[:,::q]=1; joint[::q,:]=1; put(cv2.GaussianBlur(joint,(3,3),0)*ap,np.array([.22,.21,.20],np.float32),.75)
def hard(c):   # other paved areas
    for a in((-600,-128,-430,128,8),(-745,-128,-625,-22,5),(-745,22,-625,128,5),(470,18,640,150,8),(436,-26,470,30,4),(655,-140,740,-30,5)): rrect(c,*a); c.fill()
    line(c,[(-800,0),(-430,0)],15); line(c,[(-430,0),(XB,0)],12); line(c,[(XE,0),(745,0)],12); line(c,[(-612,-150),(-612,150)],9); line(c,[(690,-150),(690,150)],9)
hm=mask(hard); put(hm,conc*.80)
# service road round the pier and along the stands
road=mask(lambda c:(c.set_line_width(9.5),rrect(c,-236,-22.5,236,22.5,10),c.stroke(),line(c,[(236,0),(330,0)],14))); put(road,asph*1.05)
# --- wear: tyre rubber, oil, dark trails along the lines
def soft(draw,sig): return cv2.GaussianBlur(mask(draw),(0,0),sig*K)
def rub(c):
    for s in(1,-1):
        for _ in range(420):
            x=R.gauss(410,70); l=R.uniform(18,70); y=s*RWY+R.choice((-3.4,3.4,-4.6,4.6))+R.gauss(0,.9); c.set_source_rgba(1,1,1,R.uniform(.05,.22)); line(c,[(x,y),(x-l,y+R.uniform(-.25,.25))],R.uniform(.35,.8))
put(mask(rub),np.array([.018,.018,.02],np.float32),.95); put(soft(lambda c:[line(c,[(560,s*RWY),(230,s*RWY)],13) for s in(1,-1)],4),np.array([.03,.03,.033],np.float32),.52)
put(soft(lambda c:[line(c,[(-600,s*RWY),(560,s*RWY)],10) for s in(1,-1)],3),np.array([.05,.05,.052],np.float32),.28)
def trail(c):
    for s in(1,-1):
        line(c,[(-300,s*LANE),(340,s*LANE)],7); line(c,[(-300,s*OUTER),(340,s*OUTER)],7)
    for t in stands: line(c,[(t['x'],t['side']*34),(t['x'],t['side']*134)],5)
put(soft(trail,1.6),np.array([.17,.165,.16],np.float32),.30)
def oil(c):
    for t in stands:
        for _ in range(26):
            c.set_source_rgba(1,1,1,R.uniform(.1,.5)); c.arc(t['x']+R.choice((-1,1))*R.gauss(5.5 if t['size']=='N' else 8,1.6),t['y']+R.gauss(0,5),R.uniform(.3,1.5),0,7); c.fill()
put(soft(oil,.35),np.array([.12,.115,.11],np.float32),.55)
crack=mask(lambda c:[line(c,[(x,s*(RWY-21)),(x+R.uniform(-.6,.6),s*(RWY+21))],.22) for s in(1,-1) for x in range(-700,700,38)]); put(crack,np.array([.05,.05,.05],np.float32),.5)
# --- paint
WH,YE,RE=np.array([.86,.86,.84],np.float32),np.array([.93,.62,.05],np.float32),np.array([.70,.07,.05],np.float32)
def txt(c,s,x,y,h,rot=0,cond=1.0):
    c.save(); c.translate(x,y); c.rotate(math.radians(rot)); c.scale(cond,-1); c.select_font_face('Liberation Sans',C.FONT_SLANT_NORMAL,C.FONT_WEIGHT_BOLD); c.set_font_size(h/.72); e=c.text_extents(s); c.move_to(-e[0]-e[2]/2,h/2); c.show_text(s); c.restore()
def white(c):
    for s in(1,-1):
        y=s*RWY; x=-560
        while x<560: line(c,[(x,y),(x+22,y)],.9); x+=36
        for e in(-1,1): line(c,[(-712,y+e*20.6),(712,y+e*20.6)],1.0)
        for d in(1,-1):
            for k in range(12):
                yy=y+(-17.6+k*3.2); line(c,[(d*704,yy),(d*676,yy)],1.75)
            for e in(-1,1): line(c,[(d*430,y+e*9),(d*385,y+e*9)],6.5)
            for q_,m in((560,3),(300,2)):
                for e in(-1,1):
                    for j in range(m): line(c,[(d*q_,y+e*(8+j*2.6)),(d*(q_-22),y+e*(8+j*2.6))],1.7)
        txt(c,'27',646,y+0,11,90,.85); txt(c,'R' if s>0 else 'L',624,y,11,90,.85); txt(c,'09',-646,y,11,-90,.85); txt(c,'L' if s>0 else 'R',-624,y,11,-90,.85)
    # service road
    c.set_dash([3,3]); c.set_line_width(.35); rrect(c,-236,-22.5,236,22.5,10); c.stroke(); line(c,[(240,0),(330,0)],.35); line(c,[(-800,0),(-432,0)],.4); c.set_dash([])
    for o in(4.3,-4.3): c.set_line_width(.3); rrect(c,-236-o,-22.5-o,236+o,22.5+o,10+o); c.stroke()
def yellow(c):
    w=.62
    for s in(1,-1):
        c.set_line_width(w); fillet(c,[(-200,s*RWY),(XW,s*RWY),(XW,s*OUTER),(330,s*OUTER)],27); c.stroke(); line(c,[(XW,s*200),(XW,-s*200)],w)
        fillet(c,[(-250,s*RWY-s*0),(XB,s*RWY),(XB,s*40)],30); c.stroke(); line(c,[(-318,s*LANE),(XE-28,s*LANE)],w)
        c.set_line_width(w); fillet(c,[(300,s*LANE),(XE,s*LANE),(XE,-s*20)],28); c.stroke()
        for t in stands:
            if t['side']!=s: continue
            x=t['x']; c.set_line_width(w); fillet(c,[(x-60,s*OUTER),(x,s*OUTER),(x,s*(NOSE+5))],29); c.stroke(); fillet(c,[(x-50,s*LANE),(x,s*LANE),(x,s*(LANE-40))],27); c.stroke(); line(c,[(x-2.2,s*(NOSE+5)),(x+2.2,s*(NOSE+5))],.8)
        for x in(XW,XB): # hold short bars
            for j in range(2): line(c,[(x-12,s*(RWY-31-j*1.6)),(x+12,s*(RWY-31-j*1.6))],.55)
            c.set_dash([1.6,1.6]); [line(c,[(x-12,s*(RWY-28.6+j*1.6)),(x+12,s*(RWY-28.6+j*1.6))],.55) for j in range(2)]; c.set_dash([])
    fillet(c,[(XE,60),(XE,-RWY),(XE-60,-RWY)],30); c.set_line_width(w); c.stroke()
    for j in range(2): line(c,[(XE-12,-(RWY-31-j*1.6)),(XE+12,-(RWY-31-j*1.6))],.55); line(c,[(XE-12,(RWY-31-j*1.6)),(XE+12,(RWY-31-j*1.6))],.55)
    for x,y in BAY: line(c,[(XB,y),(XW,y)],w); line(c,[(x+22,y-7),(x+22,y+7)],.6)
    for x in range(-560,-440,60): line(c,[(x,-120),(x,120)],.4)
def red(c):
    for t in stands:
        s=t['side']; h=PITCH[t['size']]/2-1.6; x=t['x']; far=NOSE+L[t['size']]+6; c.set_line_width(.55); c.move_to(x-h,s*30); c.line_to(x-h,s*far); c.move_to(x+h,s*30); c.line_to(x+h,s*far); c.stroke()
    line(c,[(-230,29.2),(330,29.2)],.4); line(c,[(-230,-29.2),(330,-29.2)],.4)
def wht2(c):
    for t in stands:
        s=t['side']; h=PITCH[t['size']]/2; far=NOSE+L[t['size']]+8
        txt(c,t['id'],t['x']+(9 if s<0 else -9)*0+h-7.5,s*(far-1),5.2,0)
        c.set_dash([1.2,1.2]); line(c,[(t['x']-h+5,s*32),(t['x']-h+5,s*(NOSE+24))],.3); c.set_dash([])
def yel2(c):
    for t in stands:   # painted number box
        s=t['side']; h=PITCH[t['size']]/2; far=NOSE+L[t['size']]+8; rrect(c,t['x']+h-13.5,s*(far-1)-4,t['x']+h-1.5,s*(far-1)+4,.8); c.fill()
worn=np.clip(.80+.35*(n3-.35)+.2*(n2-.5),.35,1)
put(mask(white)*worn,WH); put(mask(red)*worn,RE,.85); put(mask(yellow)*worn,YE); put(mask(yel2)*worn,YE,.95); put(mask(wht2)*worn,np.array([.03,.03,.03],np.float32))
def cars(c):
    for x0 in(-742,-742):
        for r in range(6):
            for k in range(38): line(c,[(x0+k*3,-124+r*17),(x0+k*3,-119+r*17)],.18)
put(mask(cars),WH,.7)
out=np.clip(img,0,1); out=np.where(out<=.0031308,out*12.92,1.055*np.power(np.maximum(out,1e-6),1/2.4)-.055)
cv2.imwrite('ground.png',(out[...,::-1]*255).astype(np.uint8))
