import cv2,numpy as np,sys
a,b=int(sys.argv[1]),int(sys.argv[2]);A=[]
for i in range(a,b):
    m=cv2.imread(f'work/all/{i}_a.png',0)[:1300:3,::3];A.append((m>127))
S=np.array([x.mean() for x in A]);j=np.abs(np.diff(S,2))/S.mean()*100
# trous ou bouts qui n'existent que sur une seule image
f=[((A[k]!=A[k-1])&(A[k]!=A[k+1])&(A[k-1]==A[k+1])).mean()*1000 for k in range(1,len(A)-1)]
print(a,b,'a-coup max %.2f %% img %d ; scintillement med %.2f max %.2f pour mille img %d'%(j.max(),a+1+j.argmax(),np.median(f),max(f),a+1+int(np.argmax(f))))
