"""Floodlights for dusk and night. The lamps are rendered hard (python scene.py night hard); this lays a softened
copy of their light over the calm renders, so the ground stays readable under the aircraft."""
import cv2, os, numpy as np
o=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out','')
calm={h:cv2.imread(o+f'map-{h}.png').astype(np.float32) for h in('night','dusk')}; hard=cv2.imread(o+'hard-night.png').astype(np.float32)
L=cv2.GaussianBlur(cv2.cvtColor(np.clip(hard-calm['night'],0,255),cv2.COLOR_BGR2GRAY),(0,0),3.5); f=1-np.exp(-L/70); f=.55*f+.45*cv2.GaussianBlur(f,(0,0),16)
for h,amount in(('night',.78),('dusk',.26)):
    g=calm[h]/255; lit=f[...,None]*np.array([.57,.82,1.0],np.float32); cv2.imwrite(o+f'map-{h}.png',np.clip((g+lit*amount*(.35+1.1*np.clip(g+.10,0,1)))*255,0,255).astype(np.uint8))
