"""Controle image par image : scintillement du matte, saccades de camera, images manquantes ou figees"""
import cv2,numpy as np,comp,os
from ref_plan import *
bad=[]
for k,(a,b,_) in SEG.items():
    b=min(b,330);pa=None;ar=[];ed=[]
    for n in range(a,b):
        m=cv2.imread(f'work/seg/{n}_a.png',0)[::4,::4].astype(np.float32)/255;g=cv2.resize(cv2.imread(f'work/seg/{n}.jpg',0),m.shape[::-1],interpolation=cv2.INTER_AREA)
        ar.append(m.mean())
        if pa is not None:
            fl=cv2.calcOpticalFlowFarneback(g,pg,None,.5,3,21,3,5,1.1,0);h,w=m.shape;Y,X=np.mgrid[0:h,0:w].astype(np.float32)
            d=np.abs(m-cv2.remap(pa,X+fl[...,0],Y+fl[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE));e=d[:int(h*.75)].mean()*1000;ed.append(e)
        pa,pg=m,g
    ar=np.array(ar);dd=np.abs(np.diff(ar,2))/ar.mean()*100;ed=np.array(ed)
    print(f'{k}: surface, plus grand a-coup {dd.max():.2f} % (img {a+1+dd.argmax()}) ; ecart compense du mouvement med {np.median(ed):.2f} max {ed.max():.2f} pour mille (img {a+1+ed.argmax()})')
s=np.array([comp.scale(n) for n in range(47,330)]);
for a,b in((47,133),(134,190),(264,329)):
    x=np.array([comp.scale(n) for n in range(a,b+1)]);j=np.abs(np.diff(x,3));print('camera',a,b,'a-coup max',round(j.max(),4),'img',a+int(j.argmax())+2)
