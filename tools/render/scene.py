"""The airport picture, once per hour of light."""
from common import *
import numpy as np
def island():
    X,Y,c=772,277,46; p=[(-X+c,-Y),(X-c,-Y),(X,-Y+c),(X,Y-c),(X-c,Y),(-X+c,Y),(-X,Y-c),(-X,-Y+c)]
    MT['ground']=mat('ground',image(os.path.join(HERE,'ground.png')))
    m=data('ground',[(x,y,0) for x,y in p],[tuple(range(8))],'ground'); uv=m.uv_layers.new(name='uv')
    for l in m.loops: v=m.vertices[l.vertex_index].co; uv.data[l.index].uv=((v.x-X0)/(X1-X0),(v.y+300)/600)
    obj(m); k=Kit(); k.prism(p,-5,-.05,'conc','conc'); 
    q=[(x*1.0032,y*1.009) for x,y in p]; n=len(p); k.add([(*a,1.0) for a in p]+[(*a,1.0) for a in q]+[(*a,-5) for a in q]+[(*a,0) for a in p],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[(n+i,n+(i+1)%n,2*n+(i+1)%n,2*n+i) for i in range(n)]+[(3*n+i,3*n+(i+1)%n,(i+1)%n,i) for i in range(n)],'conc'); obj(k.mesh('wall'))
    obj(data('sea',[(-2500,-2500,-3.6),(2500,-2500,-3.6),(2500,2500,-3.6),(-2500,2500,-3.6)],[(0,1,2,3)],'sea'))
    ico=[(0,0,1),(.894,0,.447),(.276,.851,.447),(-.724,.526,.447),(-.724,-.526,.447),(.276,-.851,.447),(.724,.526,-.447),(-.276,.851,-.447),(-.894,0,-.447),(-.276,-.851,-.447),(.724,-.526,-.447),(0,0,-1)]; F=[(0,1,2),(0,2,3),(0,3,4),(0,4,5),(0,5,1),(1,6,2),(2,7,3),(3,8,4),(4,9,5),(5,10,1),(6,7,2),(7,8,3),(8,9,4),(9,10,5),(10,6,1)]
    v,f=[],[]
    for i in range(n):
        (ax,ay),(bx,by)=q[i],q[(i+1)%n]; l=math.hypot(bx-ax,by-ay); nx,ny=(by-ay)/l,-(bx-ax)/l
        for _ in range(int(l*3.4)):
            t=R.random(); d=abs(R.gauss(0,1))*3.6+.2; s=R.uniform(.7,1.9); b=len(v); z=-1.2-d*.42; x,y=ax+(bx-ax)*t+nx*d,ay+(by-ay)*t+ny*d; a=R.uniform(0,6); 
            for p_ in ico: X_,Y_=p_[0]*math.cos(a)-p_[1]*math.sin(a),p_[0]*math.sin(a)+p_[1]*math.cos(a); v.append((x+X_*s*R.uniform(.75,1.2),y+Y_*s*R.uniform(.75,1.2),z+p_[2]*s*.75))
            f+=[tuple(b+j for j in t_) for t_ in F]
    obj(data('rocks',v,f,'rock'))
def pier():
    k=Kit(); xs=np.linspace(-229,229,230); m=17
    def hw(x): a=abs(x); w=16.2+.9*math.sin(x*2*math.pi/57+.6); return w*math.sqrt(max(0,1-((a-203)/26.2)**2)) if a>203 else w
    P=[[(float(x),hw(x)*math.sin(t),7.6+ (4.6*hw(x)/16.2+.5*math.sin(x*2*math.pi/57+.6))*math.cos(t)**1.25 if abs(t)<math.pi/2-.001 else 7.6) for t in np.linspace(-math.pi/2,math.pi/2,m)] for x in xs]
    v=[p for r in P for p in r]; f,ms=[],[]
    for a in range(len(xs)-1):
        for i in range(m-1):
            f.append((a*m+i,(a+1)*m+i,(a+1)*m+i+1,a*m+i+1)); u=a%12; c=abs(i-7.5); x=abs(xs[a])
            ms.append('rib' if u==0 else 'roof')
    k.add(v,f,ms,True)
    top=lambda x,t:(x,hw(x)*math.sin(t),7.68+(4.6*hw(x)/16.2+.5*math.sin(x*2*math.pi/57+.6))*math.cos(t)**1.25)
    for j in range(19):   # chevron skylights
        x0=-207+j*22.6
        for w,md in((3.3,'frame'),(2.7,'sky')):
            T=[-1.08+2.16*i/36 for i in range(37)]; e=0 if md=='frame' else .05
            q=[top(x0+abs(t)*8.5-w/2,t) for t in T]+[top(x0+abs(t)*8.5+w/2,t) for t in T]; k.add([(a,b,c+e) for a,b,c in q],[(i,37+i,38+i,i+1) for i in range(36)],md)
    # facade under the roof edge, set back a little
    for s in(1,-1):
        pts=[(float(x),s*max(0,hw(x)-1.1)) for x in xs]
        for (x0,y0),(x1,y1) in zip(pts,pts[1:]): k.add([(x0,y0,.0),(x1,y1,.0),(x1,y1,3.4),(x0,y0,3.4)],[(0,1,2,3)],'box'); k.add([(x0,y0,3.4),(x1,y1,3.4),(x1,y1,7.7),(x0,y0,7.7)],[(0,1,2,3)],'facade')
        for j in range(0,len(xs),3): x,y=pts[j]; k.box(x,y+s*.12,3.4,.22,.3,4.4,'frame')
        k.add([(float(x),s*hw(x),7.75) for x in xs]+[(float(x),s*(hw(x)+.12),7.15) for x in xs],[(j,j+1,len(xs)+j+1,len(xs)+j) for j in range(len(xs)-1)],'roof')
    for t in stands:   # fixed part of the bridges
        if not t['bridge']: continue
        s=t['side']; d=-1 if s<0 else 1; px,py=t['x']+d*(12 if t['size']=='N' else 14),s*29.2; k.box(px,s*21.6,4.0,2.9,13.4,2.9,'box',top='roof'); k.box(px,s*21.6,4.9,2.96,13.0,1.2,'facade'); k.cyl(px,py,3.9,2.35,3.3,'box',20,top='roof'); k.cyl(px,py,0,.55,4,'metal'); k.box(px,s*27.6,0,.5,.5,4,'metal')
    obj(k.mesh('pier'))
def tower():
    k=Kit(); x,y=-250,0; k.cyl(x,y,0,7.5,3.2,'box',28,top='roof'); k.cyl(x,y,0,2.7,33,'white',28,r2=2.2); 
    for z,r0,r1,h,m in((30,2.4,5.6,3.4,'white'),(33.4,5.6,5.8,.8,'white'),(34.2,5.3,6.3,3.6,'facade'),(37.8,6.9,6.9,.55,'white'),(38.35,2.4,2.0,1.6,'box')): k.cyl(x,y,z,r0,h,m,28,r2=r1)
    k.cyl(x,y,39.9,.14,7,'metal',8); k.box(x-1.2,y,39.9,.12,.12,3.6,'metal'); obj(k.mesh('tower'))
    k=Kit(); k.cyl(x,y,46.8,.35,.6,'redl',10); obj(k.mesh('beacon'))
HARD='hard' in sys.argv   # strong lamps just above the ground, softened later by blend.py
def masts():
    k=Kit(); g=Kit()
    pts=[(x,s*24.9*1.0) for s in(1,-1) for x in(-236,-172,-115,-57,0,57,115,172,234,285,334)]+[(-352,130),(-352,-130)]
    for x,y in pts:
        s=1 if y>0 else -1; hgt=19 if abs(y)<30 else 22; k.cyl(x,y,0,.32,hgt,'metal',8,r2=.18); k.box(x,y,hgt,3.4,.5,.5,'metal'); g.box(x,y+s*.35,hgt-.25,3.0,.35,.3,'lamp')
        l=bpy.data.lights.new('m','SPOT'); l.spot_size=rad(128); l.spot_blend=1.0; l.color=(1,.79,.54); l.shadow_soft_size=3.5; o=bpy.data.objects.new('m',l); o.location=(x,y+s*.8,hgt-.4 if HARD else 44); dn=Vector((0,(s*1.75 if HARD else s*.85) if abs(y)<30 else -s*.6,-1)).normalized(); o.rotation_euler=dn.to_track_quat('-Z','Y').to_euler(); o['e']=(88000.0 if abs(y)<30 else 40000.0) if HARD else 0.0; coll('site').objects.link(o); MAST.append(o)
    for x,y,e in((-690,75,30000),(-690,-75,30000),(-520,0,42000),(555,85,42000),(700,-85,16000)):
        k.cyl(x,y,0,.3,18,'metal',8); g.box(x,y,18,2.2,2.2,.3,'lamp'); l=bpy.data.lights.new('m','SPOT'); l.spot_size=rad(150); l.spot_blend=.9; l.color=(1,.80,.56); l.shadow_soft_size=1.2; o=bpy.data.objects.new('m',l); o.location=(x,y,30); o['e']=float(e)*1.3; coll('site').objects.link(o); MAST.append(o)
    obj(k.mesh('masts')); obj(g.mesh('lamps'))
def ground_lights():
    k=Kit(); dot=lambda x,y,m,s=.55,z=.25: k.box(x,y,0,s,s,z,m)
    for s in(1,-1):
        for x in range(-705,706,15):
            for e in(-1,1): dot(x,s*RWY+e*23.2,'rwl',.75)
            if x%30==0: dot(x,s*RWY,'rwl',.5,.05)
        for j in range(16):
            dot(712,s*RWY-21+j*2.8,'grnl',.8); dot(-712,s*RWY-21+j*2.8,'redl',.8)
        for x in range(725,770,12):
            for j in range(-2,3): dot(x,s*RWY+j*2.2,'rwl',.8,.8)
        for x in range(-285,360,15): dot(x,s*(OUTER+13.4),'blul'); dot(x,s*OUTER,'grnl',.38,.04)
        for x in range(-300,330,15): dot(x,s*LANE,'grnl',.38,.04)
        for x,o in((XW,13.4),(XB,13.4),(XE,13.4)):
            for y in range(150,198,12): dot(x-o,s*y,'blul'); dot(x+o,s*y,'blul')
        for j in range(4): dot(395,s*RWY+28+j*3.4,'rwl' if j<2 else 'redl',1.1,.6)
    for y in range(-190,191,14): dot(XW,y,'grnl',.38,.04); dot(XE,y,'grnl',.38,.04)
    for y in range(-135,136,15): dot(XE+13.4,y,'blul')
    obj(k.mesh('lights'))
def quarter():   # buildings around the ends of the island
    k=Kit()
    def hall(x,y,w,d,h,m='hangar',arch=6,door=1):
        n=14; r=[]
        for e in(-w/2,w/2): r.append([(x+e,y-d/2,0)]+[(x+e,y-d/2+d*i/n,h+arch*math.sin(math.pi*i/n)) for i in range(n+1)]+[(x+e,y+d/2,0)])
        k.loft(r,[m]*(n+3),True,False)
        for i in range(1,int(w/6)): X=x-w/2+i*6; q=[(X,y-d/2+d*j/n,h+.18+arch*math.sin(math.pi*j/n)) for j in range(n+1)]; k.add(q+[(a+.5,b,c) for a,b,c in q],[(j,j+1,n+2+j,n+1+j) for j in range(n)],'rib')
        for i in range(2,int(w/6)-1,3): X=x-w/2+i*6+2; j0,j1=4,10; q=[(X,y-d/2+d*j/n,h+.25+arch*math.sin(math.pi*j/n)) for j in range(j0,j1+1)]; k.add(q+[(a+2.2,b,c) for a,b,c in q],[(j,j+1,j1-j0+2+j,j1-j0+1+j) for j in range(j1-j0)],'sky')
    hall(-563,72,58,70,15); hall(-563,-66,58,82,17,arch=7)
    for y,d in((72,60),(-66,70)): k.box(-533.6,y,0,.5,d,13,'white'); [k.box(-533.2,y-d/2+j*d/6,0,.4,.5,13,'frame') for j in range(7)]
    # terminal office by the car park, round tanks, cargo hall, fire station, solar field
    k.box(-664,2+34,0,46,16,11,'facade',top='roof'); k.box(-664,36,11,49,19,.8,'roof'); k.box(-690,38,0,20,24,18,'facade',top='roof'); k.box(-690,38,18,22,26,.8,'roof'); k.box(-690,38,18.8,8,8,2.4,'box')
    for i in range(6): x,y=-728+(i%3)*24,88+(i//3)*26; k.cyl(x,y,0,9.4,9,'white',36,top='roof'); k.cyl(x,y,9,9.4,1.5,'white',36,r2=1.2); k.cyl(x,y,0,10.8,.7,'conc',36)
    hall(596,122,84,34,11,'box',arch=2.5); 
    for j in range(9): k.box(560+j*9,104.6,0,5,.5,5,'yellow' if j%4==1 else 'dark')
    k.box(454,16,0,26,15,8,'red',top='roof'); k.box(454,26.5,0,26,7,12,'white',top='roof')
    for j in range(4): k.box(444.5+j*6.4,8.4,0,4.6,.3,6,'dark')
    for r_ in range(9):
        for c in range(17):
            if 5<r_<7 and c>13: continue
            x,y=470+c*10.4,-140+r_*12.5; k.add([(x,y,1.0),(x+9.6,y,1.0),(x+9.6,y+6.4,4.4),(x,y+6.4,4.4)],[(0,1,2,3)],'solar'); k.box(x+4.8,y+5,0,8,.2,3.2,'metal')
    k.box(697,-85,0,64,40,7,'box',top='roof'); [k.box(673+i*12,-85,7,6,6,1.8,'metal') for i in range(5)]; k.box(700,100,0,40,30,9,'box',top='roof'); k.box(700,60,0,30,18,6,'white',top='roof')
    # radar
    k.cyl(420,60,0,1.6,16,'white',12); k.add([(420+9*math.cos(a)*math.cos(b_),60+9*math.cos(a)*math.sin(b_)*.2+.8,18.2+3*math.sin(a)) for a in (-.9,0,.9) for b_ in (0,math.pi)],[(0,1,3,2),(2,3,5,4)],'red')
    # cars in the car park and on the causeway
    for r_ in range(6):
        for c in range(37):
            if R.random()<.74: k.box(-740.5+c*3,-121.6+r_*17,0,1.75,4.2,1.35,R.choice(['white','white','dark','metal','box','blue','red','tyre']),R.gauss(0,.02))
    for x in range(-790,-440,23):
        if R.random()<.7: k.box(x+R.uniform(-6,6),R.choice((-3.2,3.2)),0,4.3,1.8,1.4,R.choice(['white','dark','metal','box']))
    # containers and equipment
    for i in range(34): k.box(486+(i%8)*7.2,32+(i//8)*4.4,0,6,2.5,2.5*R.choice((1,1,2)),R.choice(['blue','box','white','red','green','metal','yellow']))
    for t in stands:
        s=t['side']; h=PITCH[t['size']]/2
        for j in range(R.randint(2,5)): k.box(t['x']-h+3.6+R.uniform(-.6,.6),s*(32+j*3.4),.3,2.2,1.6,1.4,R.choice(['metal','box','white']),R.gauss(0,.15))
        k.box(t['x']+h-3.4,s*31.4,0,1.8,1.2,1.8,R.choice(['yellow','white']))
    obj(k.mesh('quarter'))
def tree_mesh(i,n=1500):
    r=random.Random(i); q=Kit(); q.cyl(0,0,0,.22,3.4,'trunk',6,r2=.14); bl=[(r.gauss(0,1.35),r.gauss(0,1.35),4.7+r.gauss(0,.9),r.uniform(1.2,2.0)) for _ in range(10)]; v,f=[],[]
    for _ in range(n):
        cx,cy,cz,g=r.choice(bl); th,u=r.uniform(0,6.283),r.uniform(-1,1); k=math.sqrt(1-u*u); d=g*r.uniform(.72,1.05); c=Vector((cx+d*k*math.cos(th),cy+d*k*math.sin(th),cz+d*u*.82)); a1=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1)*.6)).normalized(); nn=Vector((k*math.cos(th),k*math.sin(th),u+.4)); a2=nn.cross(a1).normalized(); a1=a2.cross(nn).normalized(); w=r.uniform(.2,.34); b=len(v); v+=[tuple(c-a1*w*1.5),tuple(c-a2*w*.9),tuple(c+a1*w*1.5),tuple(c+a2*w*.9)]; f.append((b,b+1,b+2,b+3))
    q.add(v,f,'leaf%d'%(i%3)); return q.mesh('tree')
def trees():
    T=[tree_mesh(i) for i in range(5)]
    def t(x,y,s=1): obj(R.choice(T),'site',(x,y,0),R.uniform(0,6),s*R.uniform(.8,1.25))
    for r_ in range(6):
        for c in range(9): t(-738+c*13,-112.5+r_*17,.8)
    for x in range(-770,-436,11):
        for y in(11.5,-11.5):
            if not(-625<x<-598): t(x+R.uniform(-2,2),y+R.uniform(-1,1),.95)
    for _ in range(150): t(R.uniform(-760,-600),R.choice((R.uniform(136,172),R.uniform(-172,-136))),1.15)
    for _ in range(90): t(R.uniform(650,760),R.uniform(-22,24) if R.random()<.3 else R.uniform(134,176),1.1)
    for _ in range(60): t(R.uniform(655,760),R.uniform(-176,-148),1.1)
    for i in range(14): a=i*2*math.pi/14; t(-250+10.5*math.cos(a),10.5*math.sin(a),.55)
    for x in range(-432,-398,9): t(x,14,.8); t(x,-14,.8)
def parked():
    n,w=aircraft('N'),aircraft('W'); obj(n,'site',(-486,84,0),rad(180)); obj(n,'site',(-484,-34,0),rad(172)); obj(w,'site',(-488,-88,0),rad(180)); obj(w,'site',(600,58,0),rad(90)); obj(n,'site',(552,60,0),rad(90))
if __name__=='__main__':
    island(); pier(); tower(); masts(); ground_lights(); quarter(); trees(); parked()
    a=sys.argv[1:]; W=int((X1-X0)*PXM); Hh=int((Y1-Y0)*math.sin(rad(EL))*PXM)//2*2
    for h in [x for x in ('gold','night','day','dusk','dawn') if x in a]:
        if 'tiny' in a: cam(0,0,X1-X0); setup(W*4//10,Hh*4//10,12); light(h); shoot(O+f't-map-{h}.png')
        elif 'crop' in a: cam(60,-20,620); setup(1550,700,20); light(h); shoot(O+f't-crop-{h}.png')
        else: cam(0,0,X1-X0); setup(W,Hh,int(os.environ.get('SPP',40)),th=.02); light(h); shoot(O+(f'hard-{h}.png' if HARD else f'map-{h}.png'))
