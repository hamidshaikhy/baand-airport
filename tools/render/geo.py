"""Baand airport in numbers. The 3D scene and the web app read the same file, so planes stop exactly on their marks."""
import json, math
EL=42.0                                   # camera height angle, the camera is orthographic and looks north
X0,X1,Y0,Y1=-800,800,-420,420             # ground covered by the map picture
PXM=2.5                                   # pixels per metre in the map picture
LANE,OUTER,RWY,RW=112,162,222,22          # taxi lane, outer taxiway, runway centre lines, runway half width
XW,XB,XE=-300,-380,372                    # west connector, holding bay, east connector
NOSE=29
L={'N':37.6,'W':55.0}; SPAN={'N':35.8,'W':47.6}; PITCH={'N':43,'W':57}
A='NNWNNWNNW'; B='WNNWNNNWN'
stands=[]
def row(side,pat,s):
    x=-214.5
    for i,k in enumerate(pat):
        w=PITCH[k]; stands.append(dict(id=f'{side}{i+1}',side=s,x=round(x+w/2,1),y=round(s*(NOSE+L[k]/2),1),size=k,bridge=True)); x+=w
row('A',A,-1); row('B',B,1)
for i,(x,s) in enumerate(((262,1),(307,1),(262,-1),(307,-1))): stands.append(dict(id=f'C{i+1}',side=s,x=x,y=round(s*(NOSE+L['N']/2),1),size='N',bridge=False))
BAY=[(-340,96),(-340,48),(-340,0),(-340,-48),(-340,-96)]
G=dict(el=EL,x0=X0,x1=X1,y0=Y0,y1=Y1,pxm=PXM,lane=LANE,outer=OUTER,rwy=RWY,xw=XW,xb=XB,xe=XE,nose=NOSE,length=L,span=SPAN,bay=BAY,stands=stands)
TS="""// Written by tools/render/geo.py. The 3D scene uses the same numbers, so planes stop exactly on their marks.
export type Size = 'N' | 'W';
export interface Stand { id: string; side: 1 | -1; x: number; y: number; size: Size; bridge: boolean }
const G = {
%s  stands: [
%s  ] as Stand[],
};
export default G;
"""
if __name__=='__main__':
    import os
    out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','src','lib','airport.ts')
    open(out,'w').write(TS%(''.join(f'  {k}: {json.dumps(v)},\n' for k,v in G.items() if k!='stands'),''.join(f'    {json.dumps(t)},\n' for t in stands))); print(len(stands),'stands')
