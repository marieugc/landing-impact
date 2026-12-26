"""Rend deux fois les memes images, dans deux navigateurs et deux ordres differents, et compare les pixels"""
import subprocess,cv2,numpy as np,shutil,os
N={'wall':list(range(48,330,9)),'cut':list(range(191,264,8)),'chat':list(range(1,74,7)),'close':list(range(331,402,9))}
N['wall']=[n for n in N['wall'] if n<191 or n>=264]
old={(l,n):cv2.imread(f'work/L/{l}_{n}.png',-1) for l in N for n in N[l]}
for l in N:
    for n in N[l]:shutil.copy(f'work/L/{l}_{n}.png',f'work/f/{l}_{n}.png')
[p.wait() for p in [subprocess.Popen(['node','rend.js',l,','.join(map(str,N[l][::-1]))+',','0']) for l in N]]
k=0
for (l,n),a in old.items():
    b=cv2.imread(f'work/L/{l}_{n}.png',-1);d=np.abs(a.astype(int)-b)
    if d.max():k+=1;print(l,n,'max',d.max(),'px touches',(d.max(2)>0).sum())
    shutil.copy(f'work/f/{l}_{n}.png',f'work/L/{l}_{n}.png')
print(len(old)-k,'/',len(old),'identiques')
