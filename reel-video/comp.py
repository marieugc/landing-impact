"""Composition image par image. usage : comp.py n0 n1 [grille]"""
import cv2,numpy as np,sys,os
from ref_plan import *
W,H=1080,1920;os.makedirs('work/out',exist_ok=True)
rng=np.interp
# zoom de camera releve sur la reference (role = 1)
CAM=dict(nom=([47,49,50,52,54,56,58,60,62,64,66,69,75,77,79,81,82,83,84,85,87,88,89,90,92,94,97,100],[1.108,1.251,1.304,1.347,1.412,1.48,1.497,1.524,1.554,1.568,1.574,1.584,1.569,1.547,1.519,1.5,1.474,1.432,1.365,1.21,1.15,1.111,1.088,1.07,1.033,1.02,1.01,1.0]),
 titre=([134,140,144,148,152,156,160,168,184,191],[1.13,1.149,1.152,1.178,1.203,1.214,1.222,1.227,1.215,1.208]))
def scale(n):
    if n<128:return 1.1*np.interp(n,*CAM['nom'])**.5
    if n<134:return 1.1*np.interp(n,[128,134],[1.006,1.02])**.5
    if n<192:return 1.1*np.interp(n,*CAM['titre'])**.5
    u=np.clip((n-296)/7,0,1);u=2*u*u if u<.5 else 1-2*(1-u)**2
    return (1.33+.03*np.clip((n-264)/30,0,1))*(1-u)+1.1*u
def load(l,n):
    f=f'work/L/{l}_{n}.png'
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
    s=scale(n);k=s/1.4;M=np.float32([[k,0,540-s*540],[0,k,1920-s*1920]])
    fi=cv2.INTER_AREA if k<.8 else cv2.INTER_LINEAR
    im=cv2.imread(f'work/seg/{n}.jpg');a=cv2.imread(f'work/seg/{n}_a.png',0)
    if k<.95:im=cv2.GaussianBlur(im,(0,0),.35/k)
    return cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32),cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[...,None].astype(np.float32)/255
YY,XX=np.mgrid[0:H,0:W]
def sil(n,im,a,k,rest,p):
    g=(255-cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32))/255;g=np.clip(g*1.15,0,1)[...,None]
    t=np.array([205,176,92],np.float32)*g*a
    if p:d=((XX%p-p/2)**2+(YY%p-p/2)**2<(p*.36)**2)[...,None];t=t*d
    return np.array([20,19,20],np.float32)*(1-a*k*g)+t*k+im*rest
def shot(n):
    im,a=cam(n);bl=np.interp(n,[133,134,136,138.5],[0,22,10,0]) if n<150 else np.interp(n,[264,267,268,269],[0,5,2,0]) if n>=264 else 0
    if bl>.2:im=cv2.GaussianBlur(im,(0,0),bl);a=cv2.GaussianBlur(a,(0,0),bl)[...,None] if a.ndim==2 or a.shape[2]==1 else a
    if 43<=n<47:return sil(n,im,a,[.55,.8,1,.95][n-43],[0,0,.01,.07][n-43],8)
    if 264<=n<267:return sil(n,im,a,[1,.8,.45][n-264],[0,.06,.4][n-264],0)
    o=over(im,load('wall',n));o=o*(1-a)+im*a;o=over(o,load('front',n))
    if 183<n<192:o=o+(np.array([246,246,250],np.float32)-o)*np.interp(n,[183,184,187,190],[0,.14,.7,.97])
    return o
def rrect(w,h,r):
    m=np.zeros((h,w),np.uint8);cv2.rectangle(m,(r,0),(w-r-1,h),255,-1);cv2.rectangle(m,(0,r),(w,h-r-1),255,-1)
    for x,y in((r,r),(w-r-1,r),(r,h-r-1),(w-r-1,h-r-1)):cv2.circle(m,(x,y),r,255,-1,cv2.LINE_AA)
    return m[...,None].astype(np.float32)/255
def tile(n,o):cv2.imwrite(f'work/out/t_{n}.png',cv2.resize(o[320:1662],(478,594),interpolation=cv2.INTER_AREA).round().clip(0,255).astype(np.uint8),[16,1])
def frame(n):
    if n<74:
        o=over(np.zeros((H,W,3),np.float32),load('chat',n))
        if n>=39:
            u=np.interp(n,[69,70,71,72,73],[0,.62,.89,.98,1]);x0,y0=round(120*(1-u)),round(433*(1-u));x1,y1=round(797+283*u),round(1637+283*u)
            w,h=x1-x0,y1-y0
            if n<43:p=np.full((h,w,3),(28,28,29),np.float32);k=(n-38)/5
            else:p=cv2.resize(shot(n),(w,h),interpolation=cv2.INTER_AREA);k=1
            m=rrect(w,h,round(26*(1-u))+1)
            q=o.copy();q[y0:y1,x0:x1]=p;mm=np.zeros((H,W,1),np.float32);mm[y0:y1,x0:x1]=m*k
            b={70:9,71:5,72:2}.get(n,0)
            if b:q=cv2.GaussianBlur(q,(0,0),b);mm=cv2.GaussianBlur(mm,(0,0),b)[...,None]
            o=o*(1-mm)+q*mm
    elif 191<=n<264:o=load('cut',n)[...,:3].astype(np.float32)
    elif n<330:o=shot(n)
    else:
        o=load('close',min(n,401))[...,:3].astype(np.float32);g=n-380
        for k,of in enumerate([105,142,160,211,241,276,297,43,70]):
            f=of+g
            if f>328:f=41+(f-329) # la vignette reboucle
            f=int(np.clip(f,47,328));r,c=divmod(k,3);t0=336+k*4;u=np.clip((n-t0+1)/5,0,1)
            if u<=0:continue
            u=1-(1-u)**3;s=.88+.12*u;im=cv2.imread(f'work/out/t_{f}.png')
            w,h=round(239*s),round(297*s);x=[164,419,675][c]+(239-w)//2;y=[532,848,1163][r]+(297-h)//2
            m=rrect(w,h,14)*u;o[y:y+h,x:x+w]=o[y:y+h,x:x+w]*(1-m)+cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)*m
    if 74<=n<330:tile(n,o)
    t=load('top',min(n,59) if n<325 else min(n,394));o=over(o,t)
    return o.round().clip(0,255).astype(np.uint8)
if __name__=='__main__':
    for n in range(int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]) if len(sys.argv)>3 else 1):
        if 47<=n<74:q=shot(n);tile(n,q);cv2.imwrite(f'work/out/in_{n}.png',q.round().clip(0,255).astype(np.uint8),[16,1])
        cv2.imwrite(f'work/out/{n}.png',frame(n),[16,1])
