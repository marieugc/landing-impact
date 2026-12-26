"""Matte de la personne (RobustVideoMatting + nettoyage OpenCV). usage: matte.py stills i n  -> images de controle du plan"""
import cv2,numpy as np,onnxruntime as ort,json,sys,os,time
P=json.load(open("plan.json"));OFF=P["off"]
def session(th=2):
    o=ort.SessionOptions();o.intra_op_num_threads=th
    return ort.InferenceSession("work/rvm_r50.onnx",o,providers=["CPUExecutionProvider"])
class M:
    def __init__(s,th=2): s.s=session(th);s.reset()
    def reset(s): s.r=[np.zeros((1,1,1,1),np.float32)]*4
    def __call__(s,bgr):
        x=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB).astype(np.float32).transpose(2,0,1)[None]/255
        out=s.s.run(None,dict(src=x,r1i=s.r[0],r2i=s.r[1],r3i=s.r[2],r4i=s.r[3],downsample_ratio=np.array([.35],np.float32)))
        s.r=out[2:];return clean(out[1][0,0])
def clean(a):
    # garde la silhouette principale, bouche les petits trous, adoucit le bord
    b=(a>.12).astype(np.uint8);b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(b)
    if n>1:
        k=1+int(np.argmax(st[1:,cv2.CC_STAT_AREA]));a=a*cv2.dilate((l==k).astype(np.uint8),np.ones((9,9),np.uint8))
    a=np.clip((a-.06)/.86,0,1)
    return cv2.GaussianBlur(a.astype(np.float32),(0,0),1.1)
if __name__=="__main__" and sys.argv[1]=="stills":
    i,n=int(sys.argv[2]),int(sys.argv[3]);m=M();os.makedirs("work/st",exist_ok=True);top={}
    for b in [b for b in P["beats"] if not os.path.exists(f"work/st/{b['still']}_a.png")][i::n]:
        f=b["still"]-OFF;c=cv2.VideoCapture("work/base.mp4");c.set(cv2.CAP_PROP_POS_FRAMES,f-7);m.reset();t=time.time()
        for k in range(8):
            ok,im=c.read();assert ok;a=m(im)
        cv2.imwrite(f"work/st/{b['still']}.png",im);cv2.imwrite(f"work/st/{b['still']}_a.png",(a*255).astype(np.uint8))
        rows=np.where((a[:,250:800]>.6).sum(1)>25)[0];top[b["id"]]=int(rows[0]);print(b["id"],rows[0],round((time.time()-t)/8,2),"s/im",flush=True)
    json.dump(top,open(f"work/top_{int(time.time())}{i}.json","w"))
