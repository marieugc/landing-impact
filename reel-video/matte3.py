"""Clip entier : image 1512x2688 + matte 1080x1920 pour chaque image i (t=i/30). usage : matte3.py i0 i1"""
import cv2,numpy as np,subprocess,sys,os,time
from matte import session,clean
a,b=int(sys.argv[1]),int(sys.argv[2]);W,H,WU=1512,2688,min(8,a:=int(sys.argv[1]));os.makedirs('work/all',exist_ok=True)
p=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-ss',f'{(a-WU)/30:.4f}','-i','assets/clip.mp4','-frames:v',str(b-a+WU),'-vf',f'fps=30,crop=1904:3384:46:456,scale={W}:{H}:flags=bicubic','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
s=session(1);r=[np.zeros((1,1,1,1),np.float32)]*4;t0=time.time();dr=np.array([.35],np.float32)
for i in range(a-WU,b):
    d=p.stdout.read(W*H*3)
    if len(d)<W*H*3:print('fin de flux',i,flush=True);break
    im=np.frombuffer(d,np.uint8).reshape(H,W,3);x=cv2.resize(im,(1080,1920),interpolation=cv2.INTER_AREA)[...,::-1].astype(np.float32).transpose(2,0,1)[None]/255
    o=s.run(None,dict(src=x,r1i=r[0],r2i=r[1],r3i=r[2],r4i=r[3],downsample_ratio=dr));r=o[2:]
    if i>=a:
        cv2.imwrite(f'work/all/{i}.jpg',im,[1,94]);cv2.imwrite(f'work/all/{i}_a.png',(clean(o[1][0,0])*255).round().astype(np.uint8),[16,1])
print(a,b,round(time.time()-t0),'s',flush=True)
