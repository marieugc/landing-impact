"""Compose les images de controle : fond + mur + personne + avant-plan, et la planche."""
import cv2,numpy as np,json,os
P=json.load(open("plan.json"));os.makedirs("stills",exist_ok=True)
def over(b,l):
    if l.shape[2]==3: return l.astype(np.float32)
    a=l[...,3:].astype(np.float32)/255;return b*(1-a)+l[...,:3]*a
T=[]
for i,b in enumerate(P["beats"]+[dict(id="coupe-chuter",still=P["cut"]["words"][-1]["f"]+14,cut=1)]):
    f=b["still"];R=lambda k:cv2.imread(f"work/lay/{k}_{f}.png",-1)
    if b.get("cut"): o=over(np.zeros((1920,1080,3),np.float32),R("front"))
    else:
        im=cv2.imread(f"work/st/{f}.png").astype(np.float32);a=cv2.imread(f"work/st/{f}_a.png",0)[...,None]/255.
        o=over(over(im,R("wall"))*(1-a)+im*a,R("front"))
    o=o.round().clip(0,255).astype(np.uint8)
    cv2.imwrite(f"stills/{i+1:02d}_{b['id']}.jpg",o,[1,93]);T.append((f,cv2.resize(o,(360,640),interpolation=cv2.INTER_AREA)))
T.sort(key=lambda x:x[0]);T=[t for _,t in T]
for n in range(0,len(T),8):
    t=T[n:n+8]+[np.zeros_like(T[0])]*(8-len(T[n:n+8]));cv2.imwrite(f"stills/planche{n//8+1}.jpg",np.vstack([np.hstack(t[:4]),np.hstack(t[4:])]),[1,90])
