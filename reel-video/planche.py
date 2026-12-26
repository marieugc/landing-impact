import sys,cv2,numpy as np
from cote import refimg
o,w=sys.argv[1],int(sys.argv[2]);T=[]
for n in map(int,sys.argv[3:]):
    b=cv2.imread(f'work/out/{n}.png');q=[b] if 222<=n<380 else [refimg(n),b];x=np.hstack([cv2.resize(i,(w,w*16//9),interpolation=cv2.INTER_AREA) for i in q]);cv2.putText(x,str(n),(6,22),0,.7,(0,255,0),2);T.append(x)
W=1920;R=[];r=[];c=0
for x in T:
    if c+x.shape[1]>W:R.append(np.hstack(r+[np.zeros((x.shape[0],W-c,3),np.uint8)]));r=[];c=0
    r.append(x);c+=x.shape[1]
R.append(np.hstack(r+[np.zeros((x.shape[0],W-c,3),np.uint8)]));cv2.imwrite(o,np.vstack(R),[1,90])
