# tous les calques du clip entier, 4 navigateurs
$1 - <<'P' | xargs -P 4 -L 1 node rend3.js
import json
p=json.load(open('full_plan.json'));G=p['grid'];C=[(c['a'],c['b']) for c in p['cuts']]
o=[('top',p['L'][-1]['rows'][0][0][1]-1,G+66),('close',G,G+72)]+[('cut',a,b) for a,b in C]
z=[74]+[x for c in C for x in c]+[G]
o+=[('front',z[i],z[i+1]) for i in range(0,len(z),2)]
z[0]=39
for i in range(0,len(z),2):o+=[('wall',a,min(a+130,z[i+1])) for a in range(z[i],z[i+1],130)]
for l,a,b in o:print(l,a,b)
P
