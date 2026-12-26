"""cote.py sortie largeur n... : rend, compose et place la reference a gauche, le mien a droite"""
import sys,subprocess,cv2,numpy as np,comp
t=[float(x.strip(',\n')) for x in open('ref/rf/pts.txt')]
def refimg(n):
    T=2.6983+n/30 if n<222 else (n-380)/30+.0
    i=min(range(len(t)),key=lambda k:abs(t[k]-T));return cv2.imread(f'ref/rn/{i+1:04d}.jpg')
R=dict(chat=(0,74),wall=(40,191),front=(76,192),cut=(191,264),close=(330,402),top=(0,450))
def need(l,n):
    a,b=R[l];return a<=n<b or(l=='wall' and 264<=n<330)
if __name__=='__main__':
    out,w=sys.argv[1],int(sys.argv[2]);N=[int(x) for x in sys.argv[3:]]
    ps=[subprocess.Popen(['node','rend.js',l,','.join(str(min(n,59) if l=='top' and n<325 else n) for n in N if need(l,n))+',','0']) for l in R if any(need(l,n) for n in N)]
    [p.wait() for p in ps]
    T=[]
    for n in N:
        a=refimg(n) if n<222 or n>=380 else np.zeros((1920,1080,3),np.uint8);b=comp.frame(n);h=w*16//9
        x=np.hstack([cv2.resize(q,(w,h),interpolation=cv2.INTER_AREA) for q in(a,b)]);cv2.putText(x,str(n),(6,22),0,.7,(0,255,0),2);cv2.rectangle(x,(0,0),(2*w-1,h-1),(0,200,0),1);T.append(x)
    c=max(1,1960//(2*w))
    while len(T)%c:T.append(T[0]*0)
    cv2.imwrite(out,np.vstack([np.hstack(T[k:k+c]) for k in range(0,len(T),c)]),[1,90])
