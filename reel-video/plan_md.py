import json
P=json.load(open("plan.json"));F=lambda x:f"{x['w']} ({x['f']})"
D={"courbe":"Courbe encadrée au-dessus (reste sur les lignes 1 à 3)","hausse":"Carte zoom sur les deux premiers points","portrait":"**Photo encadrée** de toi derrière la tête, image 611","cartes":"**3 cartes** depuis la gauche : avant, après, évolution (images 2361, 2365, 2369)","cartes2":"Cartes inclinées : après + courbe",None:""}
o=["# Plan du reel","","30 i/s. Entre parenthèses : l'image où le mot se pose. La voix démarre à l'image 90.","",
"| # | Petits mots | Gros mot au mur | Décor | Sortie |","|---|---|---|---|---|",
"| 0 | | **Chat d'ouverture** : clip en pièce jointe, demande tapée au clavier, « Je monte ton reel... », la vidéo joue dans le chat puis s'agrandit | | 108 |"]
for i,b in enumerate(P["beats"]):
    if b["id"]=="communication": o.append(f"| | | **Transition** : anneaux de points, image floue quelques images | | {P['ripple']} |")
    if b["id"]=="vraie-difference":
        c=P["cut"];w=c["words"];o.append(f"| | {', '.join(F(x) for x in w[:5])} | **{F(w[5]).upper()}** | **Plan de coupe** plein écran, image {c['start']} | {c['end']} |")
    o.append(f"| {i+1} | {', '.join(map(F,b['lead']))} | **{' / '.join(', '.join(map(F,r)) for r in b['big'])}** | {D[b['decor']]} | {b['out']} |")
o.append("| 31 | | **Chat de fin** : « Edit Breakdown », grille 3x3 qui se remplit, titre « Commente COACHING », vignettes mélangées | | ~3140 |")
open("PLAN.md","w").write("\n".join(o)+"\n")
