import cv2,numpy as np,json
P=json.load(open('full_plan.json'));G=P['grid'];C=P['cuts'];c=cv2.VideoCapture('final_complet.mp4');p=None;D=[];n=0
while 1:
    ok,f=c.read()
    if not ok:break
    f=cv2.resize(f,(108,192),interpolation=cv2.INTER_AREA).astype(np.float32)
    if p is not None:D.append(np.abs(f-p).mean())
    p=f;n+=1
D=np.array(D);print(n,'images ; figees 47-2963 :',[i+1 for i in range(46,G-1) if D[i]<.01]);print('sauts :',[(i+1,round(float(D[i]),1)) for i in range(1,len(D)-1) if D[i]>6 and D[i]>3*max(D[i-1],D[i+1])]);print('coupes prevues',[(x['a'],x['b']) for x in C],G)
