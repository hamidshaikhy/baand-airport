"""Renders to WebP for the site: grading and glow for the maps, cropping for the sprite sheets."""
import cv2, glob, os, numpy as np
here=os.path.dirname(os.path.abspath(__file__)); src=os.path.join(here,'out',''); dst=os.environ.get('MEDIA') or os.path.join(here,'..','..','public','media',''); os.makedirs(dst,exist_ok=True)
def save(n,i,q): cv2.imwrite(dst+n+'.webp',i,[cv2.IMWRITE_WEBP_QUALITY,q]); print(n,i.shape,os.path.getsize(dst+n+'.webp')//1024,'KB')
def new(n,p): o=dst+n+'.webp'; return not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(p)
def curve(i,c,sat):   # gentle contrast and saturation
    x=np.arange(256)/255.; y=np.clip(x+c*(x-.5)*(1-(2*x-1)**2)*1.6,0,1); i=cv2.LUT(i,(y*255).astype('uint8')); g=cv2.cvtColor(cv2.cvtColor(i,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR); return cv2.addWeighted(i,sat,g,1-sat,0)
def crop(i,rows,cols,px,win):   # every sprite was rendered with room around it; keep the middle, or all of it at half size
    H,W=i.shape[0]//rows,i.shape[1]//cols; out=np.zeros((rows*px,cols*px,i.shape[2]),np.uint8)
    for r in range(rows):
        for c in range(cols):
            t=i[r*H:(r+1)*H,c*W:(c+1)*W]; a=(H-win)//2; t=t[a:a+win,a:a+win]; out[r*px:(r+1)*px,c*px:(c+1)*px]=t if win==px else cv2.resize(t,(px,px),interpolation=cv2.INTER_AREA)
    return out
for p in sorted(glob.glob(src+'*.png')):
    n=os.path.basename(p)[:-4]
    if n.startswith('t-') or not new(n,p) or n.endswith('-old'): continue
    i=cv2.imread(p,cv2.IMREAD_UNCHANGED)
    if i is None: continue
    if n.startswith('map'):
        h=n[4:]; i=cv2.addWeighted(i,1.3,cv2.GaussianBlur(i,(0,0),1.0),-.3,0)
        if h in('night','dusk','dawn'):   # lamps bloom
            b=cv2.subtract(i,(188,188,188,0)); s=cv2.resize(b,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); g=cv2.addWeighted(cv2.GaussianBlur(s,(0,0),2.2),1.9,cv2.GaussianBlur(s,(0,0),8),1.3,0); i=cv2.add(i,cv2.resize(g,(i.shape[1],i.shape[0]),interpolation=cv2.INTER_LINEAR))
        if h=='day': i=cv2.multiply(i,(.90,.985,1.05,1)); i=cv2.addWeighted(i,1.04,i,0,0)   # a warmer noon
        i=curve(i,{'gold':.26,'day':.14,'dawn':.2,'dusk':.1,'night':0}[h],{'gold':1.10,'day':1.16,'dawn':1.2,'dusk':1.15,'night':1.1}[h]); save(n,i,82)
    elif n.startswith('plane'): k=n[6]; px={'N':144,'W':200}[k]; h=n[8:]; o=crop(i,9,8,px,px); o[...,:3]=cv2.multiply(o[...,:3],(.93,.99,1.03,1)) if h=='day' else o[...,:3]; c={'gold':.26,'day':.14,'dawn':.2,'dusk':.1}.get(h,0); o[...,:3]=curve(o[...,:3],c,{'gold':1.2,'day':1.08,'dawn':1.12}.get(h,1.05)) if c else o[...,:3]; save(n,o,88)
    elif n.startswith('shade'): px={'N':144,'W':200}[n[6]]; save(n,crop(i,9,8,px,px),70)
    elif n.startswith('mask'): px={'N':144,'W':200}[n[5]]; o=crop(i,9,8,px,px); m=cv2.cvtColor(o[...,:3],cv2.COLOR_BGR2GRAY); save(n,np.dstack([np.full_like(m,255)]*3+[m]),90)
    elif n.startswith('bridge'): save(n,crop(i,4,8,120,120),86)
    elif n.startswith('vehicle'): save(n,crop(i,6,16,48,48),88)
