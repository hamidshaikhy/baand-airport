"""Shared helpers: materials, meshes, aircraft, hours of light. Used by the airport picture and by every sprite sheet."""
import bpy, math, random, json, os, sys, time
from mathutils import Vector, Matrix
from geo import *
HERE=os.path.dirname(os.path.abspath(__file__)); O=os.path.join(HERE,'out',''); os.makedirs(O,exist_ok=True)
R=random.Random(11); rad=math.radians
bpy.ops.wm.read_factory_settings(use_empty=True)
import addon_utils; addon_utils.enable('cycles',default_set=True)
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'
LIT=[]; MASKABLE=[]
def _n(t,k,a):
    n=t.nodes.new(k)
    for x,v in a.items(): setattr(n,x,v)
    return n
def mat(name,build):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); N=lambda k,**a:_n(t,k,a); L=t.links.new
    out=N('ShaderNodeOutputMaterial'); L(build(N,L),out.inputs[0]); return m
def pbr(col,rough=.6,metal=0,noise=0,scale=1.0,spec=.5,coat=0):
    def b(N,L):
        p=N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal; p.inputs['Specular IOR Level'].default_value=spec; p.inputs['Coat Weight'].default_value=coat; p.inputs['Coat Roughness'].default_value=.08
        if noise:
            tc=N('ShaderNodeTexCoord'); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=5; L(tc.outputs['Object'],nz.inputs['Vector']); r=N('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position,e[1].position=.3,.7
            e[0].color=(*[c*(1-noise) for c in col],1); e[1].color=(*[min(1,c*(1+noise)) for c in col],1); L(nz.outputs[0],r.inputs[0]); L(r.outputs[0],p.inputs['Base Color'])
        else: p.inputs['Base Color'].default_value=(*col,1)
        return p.outputs[0]
    return b
def glassy(col,key,warm=(1,.74,.44)):   # dark reflective glass by day, lit rooms by night
    def b(N,L):
        p=N('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=.06; p.inputs['Specular IOR Level'].default_value=.9
        e=N('ShaderNodeEmission'); e.inputs[0].default_value=(*warm,1); tc=N('ShaderNodeTexCoord'); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.16; L(tc.outputs['Object'],nz.inputs['Vector']); r=N('ShaderNodeMapRange'); L(nz.outputs[0],r.inputs[0]); r.inputs['From Min'].default_value=.35; r.inputs['From Max'].default_value=.65; r.inputs['To Min'].default_value=.45; r.inputs['To Max'].default_value=1.2
        m=N('ShaderNodeMath',operation='MULTIPLY'); L(r.outputs[0],m.inputs[0]); LIT.append((m.inputs[1],key,1.0)); L(m.outputs[0],e.inputs[1]); a=N('ShaderNodeAddShader'); L(p.outputs[0],a.inputs[0]); L(e.outputs[0],a.inputs[1]); return a.outputs[0]
    return b
def glow(col,key,base):
    def b(N,L): e=N('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); LIT.append((e.inputs[1],key,base)); return e.outputs[0]
    return b
def foliage(col):
    def b(N,L):
        oi=N('ShaderNodeObjectInfo'); r_=N('ShaderNodeValToRGB'); L(oi.outputs['Random'],r_.inputs[0]); e=r_.color_ramp.elements; e[0].color=(*[c*.75 for c in col],1); e[1].color=(*[c*1.35 for c in col],1)
        d=N('ShaderNodeBsdfPrincipled'); L(r_.outputs[0],d.inputs['Base Color']); d.inputs['Roughness'].default_value=.6; t=N('ShaderNodeBsdfTranslucent'); L(r_.outputs[0],t.inputs[0]); m=N('ShaderNodeMixShader'); m.inputs[0].default_value=.3; L(d.outputs[0],m.inputs[1]); L(t.outputs[0],m.inputs[2]); return m.outputs[0]
    return b
def sea(N,L):
    p=N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=.09; p.inputs['IOR'].default_value=1.33; tc=N('ShaderNodeTexCoord')
    sx=N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'],sx.inputs[0]); ab=N('ShaderNodeMath',operation='ABSOLUTE'); L(sx.outputs[1],ab.inputs[0]); n0=N('ShaderNodeTexNoise'); n0.inputs['Scale'].default_value=.018; n0.inputs['Detail'].default_value=4; L(tc.outputs['Object'],n0.inputs['Vector']); k=N('ShaderNodeMath',operation='MULTIPLY_ADD'); L(n0.outputs[0],k.inputs[0]); k.inputs[1].default_value=58; L(ab.outputs[0],k.inputs[2])
    mr=N('ShaderNodeMapRange'); L(k.outputs[0],mr.inputs[0]); mr.inputs['From Min'].default_value=298; mr.inputs['From Max'].default_value=370; cr=N('ShaderNodeValToRGB'); L(mr.outputs[0],cr.inputs[0]); e=cr.color_ramp.elements; e[0].color=(.055,.235,.225,1); e[1].color=(.010,.066,.088,1); e.new(.35).color=(.022,.135,.148,1); L(cr.outputs[0],p.inputs['Base Color'])
    mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.55,1,1); mp.inputs['Rotation'].default_value=(0,0,.35); L(tc.outputs['Object'],mp.inputs[0]); a=N('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=.16; a.inputs['Detail'].default_value=7; a.inputs['Roughness'].default_value=.6; L(mp.outputs[0],a.inputs['Vector'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=1.0; L(a.outputs[0],bp.inputs['Height']); L(bp.outputs[0],p.inputs['Normal']); return p.outputs[0]
def image(path,rough=.86):
    def b(N,L):
        p=N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=rough; p.inputs['Specular IOR Level'].default_value=.25; i=N('ShaderNodeTexImage'); i.image=bpy.data.images.load(path); L(i.outputs[0],p.inputs['Base Color']); return p.outputs[0]
    return b
MT=dict(body=mat('body',pbr((.80,.80,.79),.28,0,coat=.6)),livery=mat('livery',pbr((.80,.80,.80),.30,0,coat=.6)),wing=mat('wing',pbr((.50,.52,.54),.36,.15)),slat=mat('slat',pbr((.66,.67,.68),.25,.55)),dark=mat('dark',pbr((.018,.020,.024),.15)),tyre=mat('tyre',pbr((.02,.02,.02),.8)),metal=mat('metal',pbr((.45,.45,.46),.35,.9)),
 roof=mat('roof',pbr((.70,.70,.68),.38,.0)),rib=mat('rib',pbr((.50,.50,.49),.45)),sky=mat('sky',glassy((.030,.045,.052),'sky')),facade=mat('facade',glassy((.030,.040,.046),'room')),frame=mat('frame',pbr((.16,.13,.10),.4,.6)),conc=mat('conc',pbr((.42,.40,.37),.8,0,.12,.4)),box=mat('box',pbr((.56,.55,.52),.6,0,.06,.2)),hangar=mat('hangar',pbr((.48,.50,.51),.5,.1)),yellow=mat('yellow',pbr((.80,.50,.03),.5)),red=mat('red',pbr((.52,.045,.03),.45)),white=mat('white',pbr((.78,.78,.76),.45)),blue=mat('blue',pbr((.05,.12,.25),.4)),green=mat('green',pbr((.05,.17,.10),.4)),
 rock=mat('rock',pbr((.20,.185,.165),.95,0,.35,.3)),sea=mat('sea',sea),solar=mat('solar',pbr((.012,.022,.055),.10,.0,spec=1.0)),lamp=mat('lamp',glow((1,.86,.66),'mast',1)),rwl=mat('rwl',glow((1,.93,.80),'rwy',1)),blul=mat('blul',glow((.10,.24,1),'taxi',1)),grnl=mat('grnl',glow((.10,1,.45),'taxi',.7)),redl=mat('redl',glow((1,.05,.03),'rwy',.8)),
 trunk=mat('trunk',pbr((.20,.15,.10),.9)),leaf0=mat('leaf0',foliage((.055,.100,.030))),leaf1=mat('leaf1',foliage((.085,.120,.035))),leaf2=mat('leaf2',foliage((.045,.090,.045))))
groups={}
def coll(n):
    if n not in groups: groups[n]=bpy.data.collections.new(n); S.collection.children.link(groups[n])
    return groups[n]
def data(name,v,f,ms,mi=None,smooth=False):
    m=bpy.data.meshes.new(name); m.from_pydata(v,[],f)
    for x in (ms if isinstance(ms,list) else [ms]): m.materials.append(MT[x])
    if mi: m.polygons.foreach_set('material_index',mi)
    if smooth is True: m.polygons.foreach_set('use_smooth',[True]*len(f))
    elif smooth: m.polygons.foreach_set('use_smooth',smooth)
    m.update(); return m
def obj(m,c='site',loc=(0,0,0),rz=0,sc=1):
    o=bpy.data.objects.new(m.name,m); o.location=loc; o.rotation_euler[2]=rz; o.scale=(sc,)*3 if isinstance(sc,(int,float)) else sc; coll(c).objects.link(o); return o
class Kit:   # collects many small shapes into one mesh
    def __init__(s): s.v,s.f,s.m,s.ms,s.sm=[],[],[],[],[]
    def mi(s,m):
        if m not in s.ms: s.ms.append(m)
        return s.ms.index(m)
    def add(s,v,f,m,smooth=False):
        b=len(s.v); s.v+=v; s.f+=[tuple(b+i for i in q) for q in f]; s.m+=[s.mi(x) for x in m] if isinstance(m,list) else [s.mi(m)]*len(f); s.sm+=[smooth]*len(f)
    def prism(s,p,z0,z1,m,top=None):
        n=len(p); s.add([(x,y,z0) for x,y in p]+[(x,y,z1) for x,y in p],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n,2*n))],[m]*n+[top or m])
    def box(s,x,y,z0,w,d,h,m,rz=0,top=None): c,q=math.cos(rz),math.sin(rz); s.prism([(x+a*w/2*c-b*d/2*q,y+a*w/2*q+b*d/2*c) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))],z0,z0+h,m,top)
    def cyl(s,x,y,z0,r,h,m,n=16,r2=None,top=None): r2=r if r2 is None else r2; a=[i*2*math.pi/n for i in range(n)]; s.add([(x+r*math.cos(t),y+r*math.sin(t),z0) for t in a]+[(x+r2*math.cos(t),y+r2*math.sin(t),z0+h) for t in a],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m,True); s.add([(x+r2*math.cos(t),y+r2*math.sin(t),z0+h) for t in a],[tuple(range(n))],top or m)
    def loft(s,rings,m,cap=True,smooth=True):   # rings: lists of points
        n=len(rings[0]); v=[p for r in rings for p in r]; f=[(a*n+i,a*n+(i+1)%n,(a+1)*n+(i+1)%n,(a+1)*n+i) for a in range(len(rings)-1) for i in range(n)]; s.add(v,f,m,smooth)
        if cap: s.add(list(rings[0]),[tuple(reversed(range(n)))],m if not isinstance(m,list) else m[0]); s.add(list(rings[-1]),[tuple(range(n))],m if not isinstance(m,list) else m[-1])
    def mesh(s,name): return data(name,s.v,s.f,s.ms,s.m,s.sm)
def aircraft(k):
    """Nose points to +x, origin on the ground under the middle of the fuselage."""
    LL,SP=L[k],SPAN[k]; w=k=='W'; r=2.62 if w else 1.98; zc=4.55 if w else 3.45; q=Kit(); n=48; st=[]
    def prof(t):   # t 0 nose .. 1 tail: radius scale, centre height offset
        if t<.16: u=t/.16; return math.sqrt(max(0,1-(1-u)**2.15))**1.05, -.16*r*(1-u)**1.7
        if t>.66: u=(t-.66)/.34; return (1-u**1.75*.90), .62*r*u**1.6
        return 1,0
    ts=[.0004,.004,.010,.018,.028,.040,.054,.070,.090,.115,.14,.16]+[.16+.5*i/34 for i in range(1,35)]+[.66+.34*i/22 for i in range(1,23)]; rings=[]
    for t in ts:
        s_,dz=prof(t); x=LL/2-t*LL; rings.append([(x,s_*r*math.sin(a)*1.0,zc+dz+s_*r*math.cos(a)*1.03) for a in [i*2*math.pi/n for i in range(n)]])
    ms=[]
    for a in range(len(ts)-1):
        t=(ts[a]+ts[a+1])/2; x=LL/2-t*LL
        for i in range(n):
            th=(i+.5)*360/n; th=th if th<=180 else 360-th; z=math.cos(rad(th)); m='body'
            if .070*37.6/LL<t<.100*37.6/LL and 18<th<64: m='dark'
            elif .13<t<.80 and 67.5<th<75 and a%1==0: m='dark'
            if t>.70-.10*(z*.9): m='livery' if not(67.5<th<75 and t<.80) else m
            if th>150 and .3<t<.62: m='wing'
            ms.append(m)
    q.loft(rings,ms)
    def foil(x0,y,z,c,th,vert=False,m=14):   # closed section, leading edge at x0
        p=[]
        for i in range(m):
            u=i/(m-1); X=.5*(1-math.cos(math.pi*u)); T=th*c*(1.4845*math.sqrt(X)-.63*X-1.758*X*X+1.4215*X**3-.5075*X**4)*1.0; p.append((x0-X*c,T))
        up=[(a,b) for a,b in p]; lo=[(a,-b*.8) for a,b in p[1:-1]][::-1]; return [((a,y,z+b) if not vert else (a,y+b,z)) for a,b in up+lo]
    def surf(secs,m,vert=False):
        rr=[foil(*s_,vert) for s_ in secs]
        nn=len(rr[0]); mm=[]
        for a in range(len(rr)-1):
            for i in range(nn): mm.append('slat' if m=='wing' and (i<2 or i>=nn-2) else m)
        q.loft(rr,mm if m=='wing' else m)
    b=SP/2; cr,ck,ct=(9.2,5.6,1.7) if w else (6.9,4.1,1.5); xr=LL*(.125 if w else .135); zk=zc-r*.52; sw=.60 if w else .50
    for sg in(1,-1):
        yk=b*.36; tip=b*.965
        secs=[(xr,sg*r*.55,zk,cr,.13),(xr-(yk-r*.55)*sw*1.02,sg*yk,zk+yk*.075,ck,.115),(xr-(tip-r*.55)*sw,sg*tip,zk+tip*.085+.25,ct,.10)]; xt=xr-(tip-r*.55)*sw; zt=zk+tip*.085+.25
        surf(secs if sg>0 else secs,'wing')
        rr=[foil(xt,sg*tip,zt,ct,.10),foil(xt-.75,sg*(b*.985),zt+.75,ct*.86,.10),foil(xt-1.75,sg*b,zt+2.4,ct*.5,.10)]; q.loft(rr,'livery')
        hz=zc+r*.50; hx=-LL*.375; surf([(hx,sg*.35,hz,4.9 if w else 3.9,.10),(hx-(b*.35)*.72,sg*b*.36,hz+b*.035,1.9 if w else 1.45,.09)],'wing')
        # engine
        ey=sg*(b*.335); ex=xr-abs(ey)*sw*1.0+(1.0 if w else .8); er=1.62 if w else 1.12; el=5.0 if w else 3.7; ez=zk+abs(ey)*.075-er*1.02-.12; rg=[]
        for u,rs in((0,.93),(.03,1.0),(.25,1.06),(.6,1.0),(.86,.82),(1,.66)): rg.append([(ex+el*.52-u*el,ey+er*rs*math.sin(a),ez+er*rs*math.cos(a)) for a in [i*2*math.pi/20 for i in range(20)]])
        q.loft(rg,'livery',cap=False); q.add([(ex+el*.47,ey+er*.88*math.sin(a),ez+er*.88*math.cos(a)) for a in [i*2*math.pi/20 for i in range(20)]],[tuple(range(20))],'dark'); q.loft([[(ex-el*.36-u,ey+rr_*math.sin(a),ez+rr_*math.cos(a)) for a in [i*2*math.pi/14 for i in range(14)]] for u,rr_ in((0,er*.55),(el*.26,er*.18))],'metal')
        q.box(ex-el*.10,ey,ez+er*.8,el*.62,.34,er*.62,'wing')
        gx=xr-cr*.62; gy=sg*(3.8 if not w else 4.6)
        for dx in((0,) if not w else(-.75,.75)):
            for dy in(-.42,.42): q.loft([[(gx+dx+(.56 if not w else .62)*math.cos(a),gy+dy+e,.6+(.56 if not w else .62)*math.sin(a)) for a in [i*2*math.pi/12 for i in range(12)]] for e in(-.17,.17)],'tyre')
        q.box(gx,gy,.5,.28,.28,zk-.5,'metal')
    nx=LL/2-LL*.125
    for dy in(-.28,.28): q.loft([[(nx+.38*math.cos(a),dy+e,.4+.38*math.sin(a)) for a in [i*2*math.pi/12 for i in range(12)]] for e in(-.12,.12)],'tyre')
    q.box(nx,0,.4,.2,.2,zc-r-.2,'metal')
    fx=-LL*.300; fz=zc+r*.72; H=7.9 if w else 6.1; surf([(fx+1.6,0,fz,7.4 if w else 6.0,.09),(fx-H*.30,0,fz+H*.42,5.0 if w else 4.05,.09),(fx-H*.80,0,fz+H,2.7 if w else 2.05,.085)],'livery',True)
    q.box(xr-cr*.45,0,zc-r*1.06,cr*1.25,r*1.35,r*.5,'wing')
    return q.mesh('plane'+k)
# ---- light
#        sun strength, colour, elevation, azimuth | sky | world stops | lamp levels: sky, room, mast, runway, taxi | exposure
HOURS={'dawn':dict(sun=(3.2,(1,.64,.40),17,102),k=.74,stops=[(0,(1.0,.66,.44)),(.12,(.80,.62,.54)),(.3,(.46,.52,.64)),(.7,(.22,.33,.54))],lit=(.9,.9,0,5,2.5),ex=.12),
'day':dict(sun=(4.0,(1,.95,.87),50,222),k=1.0,stops=[(0,(.80,.88,.95)),(.2,(.55,.72,.92)),(.6,(.26,.46,.80)),(.95,(.20,.38,.74))],lit=(0,.12,0,0,0),ex=-.32),
'gold':dict(sun=(5.6,(1,.62,.32),22,250),k=.66,stops=[(0,(1.25,.84,.52)),(.1,(1.0,.80,.60)),(.3,(.56,.64,.74)),(.7,(.24,.40,.66))],lit=(.25,.5,0,0,0),ex=-.05),
'dusk':dict(sun=(.55,(1,.42,.28),7,284),k=.88,stops=[(0,(1.05,.50,.34)),(.1,(.74,.44,.44)),(.3,(.36,.34,.50)),(.7,(.13,.18,.38))],lit=(3.2,3.4,1.0,22,10),ex=.22),
'night':dict(sun=(.20,(.50,.64,1),46,215),k=1.5,stops=[(0,(.030,.036,.070)),(.3,(.012,.018,.044)),(.8,(.007,.012,.032))],lit=(4.4,4.6,1.0,26,14),ex=.42)}
SUN=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); S.collection.objects.link(SUN); S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; wt=S.world.node_tree
MAST=[]
def light(h,masts=True):
    H=HOURS[h]; ss,sc,el,az=H['sun']; e,a=rad(el),rad(az); d=Vector((math.cos(e)*math.sin(a),math.cos(e)*math.cos(a),math.sin(e))); SUN.rotation_euler=d.to_track_quat('Z','Y').to_euler(); SUN.data.energy=ss; SUN.data.color=sc; SUN.data.angle=rad(.8 if h!='night' else 3)
    wt.nodes.clear(); N=lambda k,**q:_n(wt,k,q); Lk=wt.links.new; out=N('ShaderNodeOutputWorld'); bg=N('ShaderNodeBackground'); Lk(bg.outputs[0],out.inputs[0]); tc=N('ShaderNodeTexCoord'); sx=N('ShaderNodeSeparateXYZ'); Lk(tc.outputs['Generated'],sx.inputs[0]); r=N('ShaderNodeValToRGB'); Lk(sx.outputs[2],r.inputs[0]); cr=r.color_ramp
    while len(cr.elements)<len(H['stops']): cr.elements.new(.5)
    for q,(p,c) in zip(cr.elements,H['stops']): q.position=p; q.color=(*[min(c_,4) for c_ in c],1)
    dp=N('ShaderNodeVectorMath',operation='DOT_PRODUCT'); Lk(tc.outputs['Generated'],dp.inputs[0]); dp.inputs[1].default_value=(math.sin(a),math.cos(a),.05); mr=N('ShaderNodeMapRange'); Lk(dp.outputs['Value'],mr.inputs[0]); mr.inputs['From Min'].default_value=-1; mr.inputs['To Min'].default_value=.7; mr.inputs['To Max'].default_value=1.5; ml=N('ShaderNodeMath',operation='MULTIPLY'); Lk(mr.outputs[0],ml.inputs[0]); ml.inputs[1].default_value=H['k']; Lk(r.outputs[0],bg.inputs[0]); Lk(ml.outputs[0],bg.inputs[1])
    lv=dict(zip(('sky','room','mast','rwy','taxi'),H['lit']))
    for s_,key,base in LIT: s_.default_value=base*lv[key]*(60 if key=='mast' else 1)
    for o in MAST: o.hide_render=not(masts and lv['mast']>0); o.data.energy=o['e']*(1 if h=='night' else .42)
    S.view_settings.exposure=H['ex']
def setup(w,h,spp,transp=False,th=.03):
    S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=w,h,100; c=S.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=th; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=2; c.transparent_max_bounces=8; c.transmission_bounces=1; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=4; c.sample_clamp_direct=0; S.render.film_transparent=transp; S.render.use_persistent_data=True
    S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA' if transp else 'RGB'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
CAM=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); S.collection.objects.link(CAM); S.camera=CAM; CAM.data.type='ORTHO'; CAM.data.clip_end=6000
def cam(cx,cy,wm):   # look at a ground point, picture is wm metres wide
    e=rad(EL); f=Vector((0,math.cos(e),-math.sin(e))); CAM.location=Vector((cx,cy,0))-f*2000; CAM.rotation_euler=f.to_track_quat('-Z','Y').to_euler(); CAM.data.ortho_scale=wm; CAM.data.sensor_fit='HORIZONTAL'
def shoot(path): t=time.time(); S.render.filepath=path; bpy.ops.render.render(write_still=True); print('DONE',os.path.basename(path),round(time.time()-t),flush=True)
