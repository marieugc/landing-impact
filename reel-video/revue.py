"""revue.py sortie largeur n... : planche des images deja assemblees"""
import cv2,numpy as np,os,sys
o,w=sys.argv[1],int(sys.argv[2]);T=[]
for n in map(int,sys.argv[3:]):
    f=f'work/outf/{n}.png'
    if os.path.exists(f):
        x=cv2.resize(cv2.imread(f),(w,w*16//9),interpolation=cv2.INTER_AREA);cv2.putText(x,str(n),(6,20),0,.6,(0,255,0),2);T.append(x)
c=1920//w
while len(T)%c:T.append(T[0]*0)
cv2.imwrite(o,np.vstack([np.hstack(T[k:k+c]) for k in range(0,len(T),c)]),[1,90])
