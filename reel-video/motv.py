"""Image de chaque mot : temps releve dans la transcription <-> image d'arrivee a l'ecran"""
import json,re
from ref_plan import *
W=json.load(open('work/words_large-v3-turbo.json'));W=W if isinstance(W,list) else W['words']
g=lambda w:(w.get('w') or w.get('word') or '',w.get('s',w.get('start')),w.get('e',w.get('end'))) if isinstance(w,dict) else tuple(w[:3])
W=[g(w) for w in W];A=[(a,b,t) for a,b,t in SEG.values()]+[(195,216,4.92),(216,263,6.02)]
for a,b,t in sorted(A):print(a,b,' '.join(f'{w.strip()}@{a+(s-t)*30:.0f}' for w,s,e in W if t-.05<=s<t+(b-a)/30))
