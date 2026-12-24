# Makes public/coast.bin from GSHHG's full-resolution coastline (LGPL), as packed in the basemap-data-hires Python package.
#   pip download --no-deps basemap-data-hires, unzip gshhs_f.dat and gshhsmeta_f.dat into one folder, then:
#   python3 tools/coast.py <that folder> public/coast.bin
import sys, os
import numpy as np
from shapely.geometry import LineString
src, dst = sys.argv[1], sys.argv[2]
rings = []
with open(os.path.join(src, 'gshhs_f.dat'), 'rb') as f:
    for line in open(os.path.join(src, 'gshhsmeta_f.dat')):
        p = line.split(); south, north, off, n = float(p[3]), float(p[4]), int(p[5]), int(p[6])
        if int(p[0]) != 1 or north < -45 or south > -9: continue
        f.seek(off); a = np.frombuffer(f.read(n), '<f4').reshape(-1, 2)
        if a[:, 0].max() < 112 or a[:, 0].min() > 160 or a[:, 1].max() < -44.5 or a[:, 1].min() > -9: continue
        rings.append((float(p[1]), a))
rings.sort(key=lambda r: -r[0]); R = [a for _, a in rings]
def zz(n): return (n<<1)^(n>>63) if n<0 else n<<1
def vi(b,n):
    n=zz(int(n))
    while n>127: b.append(n&127|128); n>>=7
    b.append(n)
def area(a): 
    x=a[:,0]*np.cos(np.radians(a[:,1].mean()))*111.32; y=a[:,1]*110.9; return .5*np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y)
body=bytearray(); n=0; pts=0
for a in R:
    a=np.asarray(a,float); c=a.mean(0); lo=a[:,1].min()
    if not(112<c[0]<154.6 and c[1]<-10.6 or 158.9<c[0]<159.3 and c[1]<-31) or (c[0]>148 and c[1]>-12.5): continue
    A=area(a); north=c[1]>-23.5
    if abs(A)<(3 if north else .02): continue
    if np.allclose(a[0],a[-1]): a=a[:-1]
    if A<0: a=a[::-1]                      # land on the left, sea on the right
    k=np.cos(np.radians(c[1])); m=np.column_stack([a[:,0]*k,a[:,1]]); m=np.vstack([m,m[:1]])
    # finer in the south where people surf
    if len(a)>5000:
        parts=[]; north_=a[:,1]>-23.5; i=0
        while i<len(m)-1:
            j=i
            while j<len(m)-1 and north_[min(j,len(a)-1)]==north_[i] and j-i<4000: j+=1
            s=np.asarray(LineString(m[i:j+1]).simplify((.0030 if north_[i] else .00035),preserve_topology=False).coords); parts.append(s[:-1]); i=j
        q=np.vstack(parts)
    else: q=np.asarray(LineString(m).simplify(.0030 if north else .00035,preserve_topology=False).coords)[:-1]
    if len(q)<4: continue
    q=np.round(np.column_stack([q[:,0]/k,q[:,1]])*1e4).astype(int); keep=np.r_[True,np.any(np.diff(q,axis=0)!=0,axis=1)]; q=q[keep]
    vi(body,len(q)); p=np.zeros(2,int)
    for v in q: vi(body,v[0]-p[0]); vi(body,v[1]-p[1]); p=v
    pts+=len(q); n+=1
vi(body,0); open(dst,'wb').write(bytes(body)); print(n, 'pieces,', pts, 'points,', len(body) // 1024, 'KB')
