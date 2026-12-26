import cv2,numpy as np,subprocess
from cote import refimg
RN='ref/rn/'
p=subprocess.Popen('ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s 1448x1360 -r 30 -i - -i work/mix.wav -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart cote_a_cote.mp4'.split(),stdin=subprocess.PIPE)
for n in range(450):
    c=np.full((1360,1448,3),24,np.uint8);t='REFERENCE'
    if n<222 or n>=380:a=refimg(n)
    elif n<330:
        o,(x,y)=((211,(164,848)),(241,(419,848)),(276,(675,848)))[0 if n<241 else 1 if n<276 else 2]
        q=cv2.imread(f'{RN}{1+2*(n-o):04d}.jpg')[y:y+297,x:x+239];a=np.full((1920,1080,3),24,np.uint8);a[320:1662]=cv2.resize(q,(1080,1342),interpolation=cv2.INTER_CUBIC);t='REFERENCE (vignette, non filme en grand)'
    else:a=np.full((1920,1080,3),24,np.uint8);t='REFERENCE (absent de l\'enregistrement)'
    b=cv2.imread(f'work/out/{n}.png')
    for x,i,s in((8,a,t),(728,b,'TON REEL')):
        c[64:64+1280,x:x+712]=cv2.resize(i,(712,1280),interpolation=cv2.INTER_AREA)[:, :];cv2.putText(c,s,(x+8,42),0,.85,(255,255,255),2,cv2.LINE_AA)
    cv2.putText(c,str(n),(1350,42),0,.85,(140,140,255),2,cv2.LINE_AA);p.stdin.write(c.tobytes())
p.stdin.close();p.wait()
