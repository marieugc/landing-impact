"""Extraction 4K + matte par image pour un passage. usage : matte2.py <seg>"""
import cv2,numpy as np,subprocess,sys,os,time
from ref_plan import *
from matte import session,clean
k=sys.argv[1];a,b,t=SEG[k];W,H,WU=1512,2688,8;os.makedirs('work/seg',exist_ok=True)
p=subprocess.Popen(['ffmpeg','-v','error','-ss',f'{t-WU/FPS:.4f}','-i','assets/clip.mp4','-frames:v',str(b-a+WU),'-vf',f'fps=30,crop=1904:3384:46:456,scale={W}:{H}:flags=lanczos','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
s=session(2);r=[np.zeros((1,1,1,1),np.float32)]*4;t0=time.time()
for i in range(b-a+WU):
    d=p.stdout.read(W*H*3)
    if len(d)<W*H*3:print('fin de flux',i);break
    im=np.frombuffer(d,np.uint8).reshape(H,W,3);x=im[...,::-1].astype(np.float32).transpose(2,0,1)[None]/255
    o=s.run(None,dict(src=x,r1i=r[0],r2i=r[1],r3i=r[2],r4i=r[3],downsample_ratio=np.array([.25],np.float32)));r=o[2:]
    if i>=WU:
        n=a+i-WU;cv2.imwrite(f'work/seg/{n}.jpg',im,[1,97]);cv2.imwrite(f'work/seg/{n}_a.png',(clean(o[1][0,0])*255).round().astype(np.uint8),[16,1])
print(k,b-a,'images',round(time.time()-t0),'s')
