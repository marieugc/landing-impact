"""Composition image par image. usage : comp.py n0 n1 [grille]"""
import cv2,numpy as np,sys,os
import json,plan3
W,H=1080,1920;os.makedirs('work/outf',exist_ok=True)
rng=np.interp
P3=json.load(open('full_plan.json'));G0=P3['grid'];CU=[(c['a'],c['b']) for c in P3['cuts']];S3=plan3.scales();APPEL=P3['L'][-1]['rows'][0][0][1]-1   # la pastille n'arrive qu'au mot dit
def scale(n):return float(S3[min(n,G0)])
def load(l,n):
    f=f'work/LF/{l}_{n}.png'
    if not os.path.exists(f):return None
    m=cv2.imread(f,-1)
    if m.shape[2]==3:m=np.dstack([m,np.full(m.shape[:2],255,np.uint8)])
    return m
def over(b,l,k=None):
    if l is None:return b
    a=l[...,3:].astype(np.float32)/255
    if k is not None:a=a*k
    return b*(1-a)+l[...,:3].astype(np.float32)*a
def cam(n):
    s=scale(n);k=s/1.4;M=np.float32([[k,0,540-s*540],[0,k,1920-s*1920]]);q=s*1920/1920;MA=np.float32([[q,0,540-s*540],[0,q,1920-s*1920]])
    fi=cv2.INTER_AREA if k<.8 else cv2.INTER_LINEAR
    im=cv2.imread(f'work/all/{min(n-39,2924)}.jpg');a=cv2.imread(f'work/all/{min(n-39,2924)}_a.png',0)
    if k<.95:im=cv2.GaussianBlur(im,(0,0),.35/k)
    return cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32),cv2.warpAffine(a,MA,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[...,None].astype(np.float32)/255
YY,XX=np.mgrid[0:H,0:W]
def sil(n,im,a,k,rest,p):
    g=(255-cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32))/255;g=np.clip(g*1.15,0,1)[...,None]
    t=np.array([255,96,190],np.float32)*g*a
    if p:d=((XX%p-p/2)**2+(YY%p-p/2)**2<(p*.36)**2)[...,None];t=t*d
    return np.array([36,6,16],np.float32)*(1-a*k*g)+t*k+im*rest
def shot(n):
    im,a=cam(n);bl=max(np.interp(n-q,[-2,0,2,5],[0,15,8,0]) for q in P3['flou'])
    if bl>.2:im=cv2.GaussianBlur(im,(0,0),bl);a=cv2.GaussianBlur(a,(0,0),bl)[...,None] if a.ndim==2 or a.shape[2]==1 else a
    if False:return sil(n,im,a,[.55,.8,1,.95][n-43],[0,0,.01,.07][n-43],8)
    for _,e in CU:
        if e<=n<e+3:return sil(n,im,a,[1,.8,.45][n-e],[0,.06,.4][n-e],0)
    o=over(im,load('wall',n));o=o*(1-a)+im*a;o=over(o,load('front',n))
    for c0,_ in CU:
        if c0-8<n<c0:o=o+(np.array([255,225,243],np.float32)-o)*np.interp(n-c0,[-8,-7,-4,-1],[0,.14,.7,.97])
    return o
def rrect(w,h,r):
    m=np.zeros((h,w),np.uint8);cv2.rectangle(m,(r,0),(w-r-1,h),255,-1);cv2.rectangle(m,(0,r),(w,h-r-1),255,-1)
    for x,y in((r,r),(w-r-1,r),(r,h-r-1),(w-r-1,h-r-1)):cv2.circle(m,(x,y),r,255,-1,cv2.LINE_AA)
    return m[...,None].astype(np.float32)/255
def tile(n,o):cv2.imwrite(f'work/outf/t_{n}.png',cv2.resize(o[320:1662],(478,594),interpolation=cv2.INTER_AREA).round().clip(0,255).astype(np.uint8),[16,1])
def frame(n):
    if n<39:
        o=over(np.zeros((H,W,3),np.float32),load('chat',n))
        if n>=39:
            u=np.interp(n,[69,70,71,72,73],[0,.62,.89,.98,1]);x0,y0=round(120*(1-u)),round(433*(1-u));x1,y1=round(797+283*u),round(1637+283*u)
            w,h=x1-x0,y1-y0
            if n<43:p=np.full((h,w,3),(44,14,24),np.float32);k=(n-38)/5
            else:p=cv2.resize(shot(n),(w,h),interpolation=cv2.INTER_AREA);k=1
            m=rrect(w,h,round(26*(1-u))+1)
            q=o.copy();q[y0:y1,x0:x1]=p;mm=np.zeros((H,W,1),np.float32);mm[y0:y1,x0:x1]=m*k
            b={70:9,71:5,72:2}.get(n,0)
            if b:q=cv2.GaussianBlur(q,(0,0),b);mm=cv2.GaussianBlur(mm,(0,0),b)[...,None]
            o=o*(1-mm)+q*mm
    elif any(p<=n<q for p,q in CU):o=load('cut',n)[...,:3].astype(np.float32)
    elif n<G0:o=shot(n)
    else:
        o=load('close',min(n,G0+71))[...,:3].astype(np.float32);g=n-G0
        for k,of in enumerate(plan3.TUILES):
            f=of+g
            r,c=divmod(k,3);t0=G0+6+k*4;u=np.clip((n-t0+1)/5,0,1)
            if u<=0:continue
            u=1-(1-u)**3;s=.88+.12*u;im=cv2.imread(f'work/outf/t_{f}.png')
            w,h=round(239*s),round(297*s);x=[164,419,675][c]+(239-w)//2;y=[532,848,1163][r]+(297-h)//2
            m=rrect(w,h,14)*u;o[y:y+h,x:x+w]=o[y:y+h,x:x+w]*(1-m)+cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)*m
    if 74<=n<G0 and any(q<=n<q+124 for q in plan3.TUILES):tile(n,o)
    t=load('top',min(n,G0+65)) if n>=APPEL else None;o=over(o,t)
    return o.round().clip(0,255).astype(np.uint8)
if __name__=='__main__':
    for n in range(int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]) if len(sys.argv)>3 else 1):
        if False:q=shot(n);tile(n,q);cv2.imwrite(f'work/outf/in_{n}.png',q.round().clip(0,255).astype(np.uint8),[16,1])
        cv2.imwrite(f'work/outf/{n}.png',frame(n),[16,1])
