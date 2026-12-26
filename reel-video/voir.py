"""voir.py sortie largeur n... : rendu + composition des images demandees"""
import sys,subprocess,cv2,numpy as np,comp3 as comp
import os
_c=comp.cam
def cam(n):
    i=min(n-39,2925)
    if os.path.exists(f'work/all/{i+1}_a.png') or (i>2920 and os.path.exists('work/all/2925_a.png')):return _c(n)
    v=cv2.VideoCapture('work/base.mp4');v.set(1,min(i,2920));im=v.read()[1];s=comp.scale(n);M=np.float32([[s,0,540-s*540],[0,s,1920-s*1920]])
    im=cv2.warpAffine(im,M,(1080,1920));cv2.putText(im,'SANS MATTE',(60,1800),0,2,(0,255,255),5);return im.astype(np.float32),np.zeros((1920,1080,1),np.float32)
comp.cam=cam
o,w=sys.argv[1],int(sys.argv[2]);N=[int(x) for x in sys.argv[3:]];G=comp.G0;cut=lambda n:any(a<=n<b for a,b in comp.CU)
R=dict(chat=lambda n:n<76,wall=lambda n:40<=n<G and not cut(n),front=lambda n:74<=n<G and not cut(n),cut=cut,close=lambda n:n>=G,top=lambda n:1)
ps=[]
for l,q in R.items():
    X=sorted({(min(n,59) if n<G-2 else min(n,G+65)) if l=='top' else min(n,G+71) if l=='close' else n for n in N if q(n)})
    if X:ps.append(subprocess.Popen(['node','rend3.js',l,','.join(map(str,X))+',','0']))
[p.wait() for p in ps];T=[]
for n in N:
    x=cv2.resize(comp.frame(n),(w,w*16//9),interpolation=cv2.INTER_AREA);cv2.putText(x,f'{n} {(n-39)/30:.1f}s',(6,22),0,.6,(0,255,0),2);T.append(x)
c=1920//w
while len(T)%c:T.append(T[0]*0)
cv2.imwrite(o,np.vstack([np.hstack(T[k:k+c]) for k in range(0,len(T),c)]),[1,90])
