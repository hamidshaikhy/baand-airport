"""Moving things as sprite sheets: aircraft (64 headings + nose-up frames), their shadows, livery masks, bridges, vehicles."""
from common import *
A=sys.argv[1:]; SP=3.0
g0=data('g0',[(-2000,-2000,-.02),(2000,-2000,-.02),(2000,2000,-.02),(-2000,2000,-.02)],[(0,1,2,3)],'conc'); BOUNCE=obj(g0,'g'); BOUNCE.visible_camera=False
CATCH=obj(g0.copy(),'g',(0,0,.01)); CATCH.is_shadow_catcher=True
TOP=bpy.data.objects.new('top',bpy.data.lights.new('top','SUN')); TOP.data.angle=rad(50); TOP.data.color=(1,.80,.56); TOP.rotation_euler=(rad(12),rad(8),0); S.collection.objects.link(TOP)
def lit(h):
    light('night' if h=='dark' else h,False); TOP.data.energy={'night':1.35,'dusk':.40}.get(h,0); TOP.hide_render=TOP.data.energy==0
se=math.sin(rad(EL))
def place(cx,cy,row,col,rows,cols,cell,up): return ((col+.5-cols/2)*cell*2, ((rows/2-row-.5)*cell*2-up)/se)
def frame(rows,cols,cell,px): cam(0,0,cols*cell*2); return cols*px*2,rows*px*2
MASK=False
def mask_mode(on):   # white where the airline colour goes, black elsewhere
    global MASK
    for k,m in MT.items():
        t=m.node_tree; out=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]
        if on:
            m['old']=out.inputs[0].links[0].from_node.name; m['sock']=out.inputs[0].links[0].from_socket.name; e=t.nodes.new('ShaderNodeEmission'); e.name='MASKE'; c=1.0 if k=='livery' else 0.0; e.inputs[0].default_value=(c,c,c,1); t.links.new(e.outputs[0],out.inputs[0])
    S.view_settings.view_transform='Raw'; S.view_settings.look='None'; S.view_settings.exposure=0
HS=['gold','night','dusk','day','dawn','dark']
if 'planes' in A:
    for k,cell,px in(('N',48,144),('W',66.6667,200)):
        m=aircraft(k); rows,cols=9,8; ob=[]
        for i in range(70):
            r,c=divmod(i,8); th=i*360/64 if i<64 else 180; x,y=place(0,0,r,c,rows,cols,cell,3.0); o=obj(m,'p'+k,(x,y,0),rad(th))
            if i>=64: p=rad((i-63)*2); o.rotation_euler=(Matrix.Rotation(rad(180),4,'Z')@Matrix.Rotation(-p,4,'Y')).to_euler(); o.location.z=.6+math.sin(p)*L[k]*.10
            ob.append(o)
        W,H=frame(rows,cols,cell,px)
        for h in HS:
            f=O+f'plane-{k}-{h}.png'
            if not os.path.exists(f): CATCH.hide_render=True; setup(W,H,28,True); lit(h); shoot(f)
            f=O+f'shade-{k}-{h}.png'
            if not os.path.exists(f) and h!='dark':
                CATCH.hide_render=False; BOUNCE.hide_render=True
                for o in ob: o.visible_camera=False
                setup(W//2,H//2,24,True); lit(h); shoot(f); BOUNCE.hide_render=False
                for o in ob: o.visible_camera=True
        for o in ob: o.hide_render=True
    for k,cell,px in(('N',48,144),('W',66.6667,200)):
        f=O+f'mask-{k}.png'
        if os.path.exists(f): continue
        for o in groups['pN'].objects: o.hide_render=k!='N'
        for o in groups['pW'].objects: o.hide_render=k!='W'
        W,H=frame(9,8,cell,px); CATCH.hide_render=True; BOUNCE.hide_render=True; setup(W,H,16,True); S.cycles.use_denoising=False
        if not MASK: mask_mode(True); MASK=True
        S.view_settings.view_transform='Raw'; S.view_settings.look='None'; shoot(f)
if 'bits' in A and MASK: sys.exit('run the bits on their own: python sprites.py bits')
if 'bits' in A:
    # bridges: rows A/N A/W B/N B/W, eight frames from parked to docked
    cell,px=40,120
    def bridge(ln):
        q=Kit(); z=4.0; q.box(ln*.32,0,z,ln*.64,2.5,2.7,'box',top='roof'); q.box(ln*.32,0,z+.8,ln*.62,2.56,1.1,'facade'); q.box(ln*.66,0,z-.25,ln*.62,3.0,3.1,'white',top='roof'); q.box(ln*.66,0,z+.8,ln*.60,3.06,1.1,'facade'); q.box(ln*.98,0,z-.4,3.2,3.7,3.5,'white',top='roof'); q.box(ln*.98+1.5,0,z,.5,3.2,2.6,'tyre'); q.box(ln*.74,0,0,.5,2.4,z,'metal'); q.box(ln*.74,0,.0,1.1,3.0,.8,'tyre'); return q.mesh('br')
    ob=[]
    for r,(s,k) in enumerate(((-1,'N'),(-1,'W'),(1,'N'),(1,'W'))):
        d=-1 if s<0 else 1; ox=12 if k=='N' else 14; doorx=(1.98 if k=='N' else 2.62)+1.9; doory=NOSE+(5.6 if k=='N' else 7.6); vx,vy=-d*(ox-doorx),s*(doory-29.2); dock=math.atan2(vy,vx); full=math.hypot(vx,vy); park=math.atan2(s*1.0,-d*.10)
        for c in range(8):
            t=c/7; a0,a1=park,dock; da=(a1-a0+math.pi)%(2*math.pi)-math.pi; x,y=place(0,0,r,c,4,8,cell,0); ob.append(obj(bridge(6.6+(full-1.4-6.6)*t),'b',(x,y,0),a0+da*t))
    kinds=[]
    def veh(fn): q=Kit(); fn(q); kinds.append(q.mesh('v'))
    wheels=lambda q,xs,w=1.05,r=.45:[q.loft([[(x+r*math.cos(a),y*w+e,r+r*math.sin(a)) for a in [i*2*math.pi/10 for i in range(10)]] for e in(-.18,.18)],'tyre') for x in xs for y in(-1,1)]
    def tug(q): q.box(0,0,.35,6.6,3.1,1.05,'yellow'); q.box(-1.9,0,1.4,1.7,2.3,1.0,'dark',top='white'); q.box(1.9,0,1.4,2.2,2.2,.35,'dark'); wheels(q,(-2.0,2.0),1.45,.6)
    def fuel(q): q.box(3.3,0,.5,2.0,2.4,2.3,'white'); q.box(4.05,0,1.5,.6,2.2,.9,'dark'); q.box(-1.1,0,.6,6.8,2.4,.4,'metal'); q.loft([[(x,1.18*math.sin(a),2.05+1.08*math.cos(a)) for a in [i*2*math.pi/16 for i in range(16)]] for x in(-4.4,2.1)],'green'); q.box(-1.1,0,3.05,5.6,.7,.14,'metal'); wheels(q,(3.2,-2.4,-3.6),1.1)
    def cater(q): q.box(3.0,0,.5,2.0,2.4,2.2,'white'); q.box(3.7,0,1.5,.7,2.2,.8,'dark'); q.box(-1.0,0,1.6,5.8,2.5,3.0,'white',top='roof'); q.box(-1.0,0,2.2,5.84,2.54,.7,'blue'); q.box(-1.0,0,.5,5.4,1.6,1.1,'metal'); wheels(q,(2.9,-2.4),1.1)
    def bags(q):
        q.box(4.6,0,.35,2.3,1.4,.8,'yellow'); q.box(4.2,0,1.1,.9,1.2,.7,'dark',top='white')
        for i,x in enumerate((1.7,-1.6,-4.9)): q.box(x,0,.5,2.8,1.6,.2,'metal'); [q.box(x-1.0+j*.68,.0+(.22 if j%2 else -.2),.7,.6,1.05,.55+.2*((i+j)%3),['blue','red','dark','green','box'][(i*2+j)%5]) for j in range(4)]; q.box(x,0,1.95,2.8,1.6,.08,'white') if i==2 else None
        wheels(q,(4.0,5.2,1.0,2.4,-2.3,-.9,-5.6,-4.2),.62,.3)
    def bus(q): q.box(0,0,.4,12.4,2.8,.7,'white'); q.box(0,0,1.1,12.4,2.8,1.35,'facade'); q.box(0,0,2.45,12.5,2.9,.45,'white'); q.box(-2,0,2.9,3.0,1.5,.3,'metal'); q.box(3,0,2.9,2.4,1.5,.3,'metal'); wheels(q,(-4,4),1.25,.5)
    def stairs(q): q.box(-1.8,0,.4,3.4,1.9,1.0,'white'); q.box(-3.0,0,1.4,1.0,1.8,.9,'dark',top='white'); n=9; [q.box(-1.6+i*.62,0,.9+i*.32,.62,1.7,.3,'metal') for i in range(n)]; q.box(4.4,0,3.7,1.6,2.0,.2,'metal'); [q.box(1.2,y,1.2,6.6,.08,.9,'white') for y in()]; wheels(q,(-2.6,1.2),.9,.4)
    for f in(tug,fuel,cater,bags,bus,stairs): veh(f)
    vb=[]
    for r,m in enumerate(kinds):
        for c in range(16): x,y=place(0,0,r,c,6,16,16,0); vb.append(obj(m,'v',(x,y,0),rad(c*22.5)))
    BOUNCE.hide_render=True; CATCH.hide_render=False
    for h in HS:
        if not os.path.exists(O+f'bridge-{h}.png') and h!='dark':
            for o in vb: o.hide_render=True
            for o in ob: o.hide_render=False
            setup(*frame(4,8,cell,px),28,True); lit(h); shoot(O+f'bridge-{h}.png')
        if not os.path.exists(O+f'vehicle-{h}.png') and h!='dark':
            for o in vb: o.hide_render=False
            for o in ob: o.hide_render=True
            setup(*frame(6,16,16,48),28,True); lit(h); shoot(O+f'vehicle-{h}.png')
