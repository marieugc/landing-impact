"""Construit plan.json et verifie chaque mot affiche contre la transcription (les deux modeles)."""
import json,re,unicodedata,sys
from plan_data import *
FPS,OFF=30,90          # OFF : 90 images de chat avant le premier mot
f=lambda t:OFF+round(t*FPS)
def n(s): return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFD",s.lower().replace("œ","oe")).encode("ascii","ignore").decode())
T=[json.load(open(f"work/words_{m}.json")) for m in("large-v3-turbo","small")]
def dev(w,t):
    best=[]
    for tr in T:
        b=9
        for i in range(len(tr)):
            for k in(1,2,3):
                if n("".join(x["w"] for x in tr[i:i+k]))==n(w): b=min(b,abs(tr[i]["s"]-t))
        best.append(b)
    return best
bad=0;beats=[];prev=0
def chk(w,t):
    global bad
    d=dev(w,t)
    if min(d)>.10: bad+=1; print("  A VOIR",w,t,[round(x,2) for x in d])
    return dict(w=w,t=t,f=f(t))
for id,out,lead,big,decor,o in L:
    b=dict(id=id,lead=[chk(*x) for x in lead],big=[[chk(*x) for x in r] for r in big],decor=decor,out=f(out),**o)
    first=b["lead"][0]["f"]
    assert first>=prev,(id,first,prev)
    prev=b["out"]; b["in"]=first
    b["still"]=min(b["big"][-1][-1]["f"]+(20 if o.get("letters") else 12),b["out"]-7); beats.append(b)
cut=dict(start=f(CUT["start"]),end=f(CUT["end"]),words=[chk(*x) for x in CUT["words"]])
import glob
top={};[top.update(json.load(open(x))) for x in glob.glob("work/top*.json")]
for b in beats:
    if b["id"] in top: b["headTop"]=top[b["id"]]
json.dump(dict(fps=FPS,off=OFF,beats=beats,cut=cut,curve=CURVE,labels=LABELS,ripple=f(15.2)),open("plan.json","w"),ensure_ascii=False,indent=1)
print(len(beats),"lignes,",bad,"mots a revoir")
