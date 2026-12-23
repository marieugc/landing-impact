# Booty Flow — Générateur de diètes 💜

Logiciel pour générer les plans alimentaires des élèves du coaching Booty Flow : fiches élèves, calcul des macros,
diète complète avec 3 variantes par repas, verrouillage, liste de courses, export PDF et sauvegarde.

**Toutes les données restent sur ton ordinateur** (dans le navigateur). Rien n'est envoyé sur Internet.
Pense à faire une **sauvegarde** régulière (menu « Sauvegarde »).

---

## Option 1 : l'utiliser en ligne, sans rien installer (le plus simple)

Une fois la pull request fusionnée et GitHub Pages activé (voir le `GUIDE.md` à la racine du dépôt), ouvre :

```
https://marieugc.github.io/landing-impact/dietes/
```

L'adresse est publique mais **les données ne le sont pas** : chaque navigateur a sa propre base, vide au départ.
Tes élèves ne sont visibles que sur ton ordinateur, dans ton navigateur.
Garde toujours le même navigateur (Chrome par exemple) et ne vide pas ses « données de site ».

## Option 2 : la lancer sur ton ordinateur

1. Installe **Node.js** (version « LTS ») depuis https://nodejs.org (clique, suivant, suivant… comme un logiciel classique).
2. Télécharge le dépôt : sur GitHub, bouton vert **Code** → **Download ZIP**, puis dézippe-le.
3. Ouvre le dossier `generateur-dietes` dans un terminal :
   - **Mac** : clic droit sur le dossier → *Services* → *Nouveau terminal au dossier*.
   - **Windows** : ouvre le dossier, clique dans la barre d'adresse, tape `cmd` puis Entrée.
4. La première fois seulement, tape : `npm install` (puis Entrée, attends la fin).
5. Pour lancer l'application, tape : `npm run dev` puis ouvre l'adresse affichée (http://localhost:5173) dans ton navigateur.
6. Pour l'arrêter : `Ctrl + C` dans le terminal.

> Les données de la version locale (localhost) et celles de la version en ligne sont **séparées**.
> Pour passer de l'une à l'autre : « Sauvegarde » → télécharger, puis importer de l'autre côté.

---

## Comment l'utiliser

1. **✨ Nouveau plan** (écran d'accueil) : prénom, **poids**, **taille**, âge, objectif, séances, puis tes **indications** en texte libre.
2. Sous le texte, le générateur affiche ce qu'il a **compris**, ce qu'il **n'applique pas** et ce qu'il n'a **pas compris**.
   Une allergie non reconnue apparaît en rouge : ajoute alors l'aliment dans « Aliments refusés ».
3. Les calories sont proposées automatiquement. Tu peux écrire les tiennes (dans les cases ou dans les indications).
4. **Générer le plan alimentaire** : chaque repas a jusqu'à 3 choix. Tu peux changer un aliment, une quantité, régénérer ou verrouiller un repas.
   Pour modifier les indications plus tard : change le texte puis **Appliquer et régénérer**.
5. **Générer le PDF** : mise en page des plans Booty Flow (jours training, jours off, équivalences et règles, liste de courses si tu la coches).
   Coche « Plusieurs choix par repas » pour afficher les choix numérotés 1, 2, 3. Le PDF apparaît à l'écran avec « Enregistrer » et « Ouvrir »,
   même si le navigateur bloque le téléchargement automatique.
   Les indications ne sont jamais imprimées ; seul le « message personnalisé » l'est.

### Ce que les indications comprennent

| Tu veux… | Exemples |
|---|---|
| Écarter un aliment | « n'aime pas le saumon ni les brocolis », « pas de quinoa », « remplace le riz par du quinoa » |
| Privilégier un aliment | « préfère la patate douce », « uniquement du riz » |
| Allergie, régime | « allergique aux fruits à coque », « sans lactose », « sans gluten », « végétarienne », « vegan » |
| Calories | « 1900 kcal training et 1650 kcal repos », « +150 kcal », « baisser de 200 kcal » |
| Glucides, lipides | « +50 g de glucides les jours d'entraînement », « moins de glucides », « 60 g de lipides » |
| Taille des repas | « dîner léger », « pas faim le matin », « gros déjeuner » |
| Entraînement | « s'entraîne à 12h », « 5 séances par semaine » |
| Objectif | « prise de masse », « perte de gras », « recomposition » |
| Fruit le matin | « avec un fruit au petit-déjeuner » |

La lecture se fait par des règles, dans le navigateur : pas d'intelligence artificielle, pas d'abonnement, rien n'est envoyé.
Une préférence vaut pour tous les repas (« riz le midi » privilégie le riz partout).

6. **Copier la diète (texte)** : choisis les journées et ce que tu veux inclure (macros, variantes, liste de courses),
   clique sur **📋 Copier le texte** puis colle (Ctrl+V / Cmd+V) dans Canva, Word, Google Docs ou Notion pour la mettre
   en page à ton image. Dans Word et Google Docs, les titres et tableaux sont conservés. Bouton **.txt** pour télécharger un fichier texte.
7. **📝 Mettre en page une diète** (menu, ou bouton dans la fiche d'une élève) : colle le texte d'une diète que tu as
   écrite toi-même (Notes, Word, WhatsApp…). Le logiciel reconnaît les journées (« Jour training », « Jour repos »…),
   les repas (« Petit-déjeuner », « Collation », « Dîner (20h) »…), les aliments et leurs quantités (« 150 g de skyr »,
   « riz 180 g cuit », « 2 œufs », « 40 g flocons + 1 banane »), les alternatives (« ou 120 g saumon ») et les conseils.
   L'aperçu se met à jour pendant que tu tapes ; **Générer le PDF** le met en page avec ton logo
   (fond clair ou violet néon). Ton logo se change dans « Réglages » → PDF.
8. **Aliments** : vérifie les valeurs (reprises de la table CIQUAL, à contrôler), ajoute tes marques de whey, crème de riz, compote.
9. **Réglages** : g/kg de protéines par objectif, lipides, refeed, cétogène, répartition entre les repas, nom affiché sur le PDF.
10. **Sauvegarde** : télécharge un fichier `.json` avec tout, et réimporte-le si besoin.

## Règles de la méthode

- **Protéines : 2 g par kg** de poids de corps, tous les jours. Lipides 0,9 g/kg, glucides = le reste.
- **Jour training toujours plus élevé que le jour repos** (au moins 100 kcal, sinon le repos est abaissé).
- **Chiffres ronds** : paliers de 50 g dans l'assiette (riz, quinoa, pomme de terre, patate douce, viande, poisson, skyr, compote),
  10 g pour ce qui se pèse sec (crème de riz, farine de sarrasin, avoine), 5 g pour la whey, l'huile et les oléagineux.
  Le total réel de la journée peut donc s'écarter un peu de la cible (±5 g de protéines, ±10 g de glucides, ±5 g de lipides, ±50 kcal) : le PDF affiche le total réel.
- **Petit-déjeuner** : œufs entiers, avec ou sans blancs d'œufs + farine de sarrasin, crème de riz ou avoine.
- **Midi** : protéine + riz, quinoa, pomme de terre ou patate douce + légumes. **Soir** : pareil, toujours avec un poisson blanc ou gras.
- **Jour training** : petit-déjeuner, midi, collation, pré-training (crème de riz pesée sèche + banane), post-training (whey hydrolysée + compote), soir.
- **Jour repos** : petit-déjeuner, midi, collation de l'après-midi, soir. Ni pré ni post-training.
- Si une allergie ou un régime empêche une règle (pas de poisson, pas d'œufs…), un remplacement est fait et signalé en haut du plan.
- Riz, quinoa, pommes de terre et patates douces sont pesés **cuits** (réglage), viande et poisson crus. Liste de courses en poids cru.
- 4 kcal / g de protéines et de glucides, 9 kcal / g de lipides.
- Phases : refeed (+30 % de kcal en glucides), diet break (calories à la maintenance), cétogène (30 g de glucides,
  lipides = le reste, structure jour repos, donc sans pré ni post-training) avec un jour rebond glucidique.

## Pour les curieux (technique)

React + Vite + TypeScript, stockage IndexedDB (Dexie), PDF avec jsPDF.

| Commande | Rôle |
|---|---|
| `npm run dev` | lance l'application en local |
| `npm test` | lance les tests automatiques du moteur de calcul |
| `npm run demo` | affiche une diète générée dans le terminal |
| `npm run build` | reconstruit la version en ligne dans `../dietes/` |

Le moteur de calcul est dans `src/engine/` (sans interface), les tests dans `tests/`.
Le dossier `../dietes/` est **généré** par `npm run build` : ne le modifie pas à la main.
