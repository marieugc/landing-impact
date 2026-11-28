# landing-impact
page de vente ugc pixel

## App Booty Flow (PWA)

L'application de coaching (espace élève + espace coach) est dans le dossier [`app/`](app/).
Pour la mettre en ligne pas à pas, suis le [**GUIDE.md**](GUIDE.md).

### Pilotage 📈 (espace coach › Pilotage)

Ton tableau de bord business, à remplir chaque jour depuis ton téléphone, pour viser 15 000 € par mois (offre à 1 800 € sur 6 mois, soit 9 clientes).
Aucun chiffre n'est inventé : tout vient de ce que tu saisis ; quand il manque des données, l'écran te dit quoi remplir.

- **Ma journée** : la date du jour est déjà remplie, des compteurs + / − (conversations DM ouvertes, qualifiées, relances, mots-clés commentés, abonnés gagnés, contenus postés). Chaque toucher est enregistré. Choisis une autre date pour corriger un jour passé.
- **Appels** : une fiche par R1 ou R2 (source, contenu d'origine relié à l'onglet Contenus, présente, résultat, montant, problématique, objection, lien Drive / Fathom, transcript collé, ce que tu as appris). Recherche et filtres. **Import CSV** pour reprendre ton tableau actuel.
- **Contenus** : une fiche par contenu (type TOFU / MOFU / BOFU…, format, hook, mot-clé, vues, abonnés, commentaires, DM, enregistrements, partages). Les R1 sont comptés automatiquement à partir des appels reliés. **Import CSV** aussi.
- **Tableau de bord** : ton tunnel par semaine ou par mois (conversations DM → R1 réservés → R1 honorés → R2 → ventes → CA) avec les taux, comparés à la période précédente et à ton objectif ; le **calcul à l'envers** (R1, conversations par jour et setters nécessaires avec tes vrais taux) ; le **goulot d'étranglement** ; tes **3 meilleures semaines** et ce qui les distingue ; la performance par source et par contenu ; les objections ; le CA du mois et ce qu'il reste à signer ; les décisions en retard. Le dimanche, une bannière « Ton point de la semaine t'attend ».
- **Analyses** : boutons « Analyse ma semaine » et « Analyse mon mois ». Les données de la période sont envoyées à Claude par la fonction Supabase `analyse-pilotage` ; la réponse (chiffres, goulot, ce qu'il faut reproduire, ajuster, objections, une décision avec échéance) est gardée dans l'historique.
- **Décisions** : décision, pourquoi, échéance, statut, ce que ça a donné. La décision proposée par l'analyse s'ajoute en un clic. « Recruter une setter » est là dès le départ.
- **Réglages** : objectif de CA, prix de l'offre, capacité d'une setter (40 conversations / jour), nombre de semaines pour les taux réels, taux cibles facultatifs.

**À faire une seule fois :**

1. **La base** : Supabase › SQL Editor › New query › colle tout [`supabase/pilotage.sql`](supabase/pilotage.sql) › Run (après `schema.sql`). Tu peux le relancer sans risque. Toutes les tables sont réservées au compte coach.
2. **La clé API Claude** : sur [console.anthropic.com](https://console.anthropic.com) › API Keys › Create Key, copie la clé (`sk-ant-…`).
   Puis Supabase › **Edge Functions › Secrets** › Add new secret : nom `ANTHROPIC_API_KEY`, valeur = ta clé.
   ⚠️ Ne la mets **jamais** dans `app/js/config.js` ni ailleurs dans GitHub : elle reste uniquement dans les secrets Supabase.
3. **La fonction** : Supabase › Edge Functions › Deploy a new function › **Via Editor**, nomme-la exactement `analyse-pilotage`,
   crée deux fichiers en copiant [`supabase/functions/analyse-pilotage/index.ts`](supabase/functions/analyse-pilotage/index.ts) et
   [`prompt.ts`](supabase/functions/analyse-pilotage/prompt.ts), puis **Deploy**. Laisse **« Verify JWT » activé** : seule la coach connectée peut l'appeler.
   (Avec la CLI Supabase : `supabase functions deploy analyse-pilotage` puis `supabase secrets set ANTHROPIC_API_KEY=sk-ant-…`.)
4. **Notification du dimanche** (facultatif, si tu as déjà les notifications coach) : Edge Functions › `rappels-bilans` › Code : colle la nouvelle
   version de `supabase/functions/rappels-bilans/index.ts` › Deploy. Tu reçois « Ton point de la semaine » le dimanche à 10 h.

Modèle utilisé : Claude Opus 5.5 (`claude-opus-5-5`, modifiable en haut de `prompt.ts`). Chaque analyse coûte quelques centimes, facturés sur ton compte API Claude.
En mode démo, tout le module fonctionne sauf l'analyse par Claude.

**Import CSV** : dans ton tableur, Fichier › Télécharger › CSV. La première ligne doit porter les noms des colonnes
(date, prénom, type, source, contenu, présente, résultat, montant, objection… pour les appels ; date, lien, type, format, hook, vues… pour les contenus).
Les noms approchants sont reconnus, les dates `2026-11-28` ou `28/11/2026` aussi, et les lignes déjà présentes sont ignorées. Un modèle vide est téléchargeable dans la fenêtre d'import.

**Tests des calculs** : `node --test app/tests/pilotage.test.mjs supabase/tests/analyse-pilotage.test.ts`

## Outil « GluteLab · Séance express » 🍑

Générateur de séances d'hypertrophie des fessiers pour coachs, dans [`glutelab/index.html`](glutelab/index.html) :
séance sur mesure selon le profil de la cliente (niveau, zone à galber, bassin, proportions, ressenti, contraintes, durée),
consignes techniques, techniques d'intensité, progression sur un bloc de 4 semaines + deload, bouton « Copier ».
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/glutelab/`

## Test « Fessier court ou fessier long ? » 🍑

Mini-guide interactif (lead magnet) dans [`test-fessier/index.html`](test-fessier/index.html).
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/test-fessier/`

## Tunnel « RECOMP » 💜

Quiz de recomposition corporelle → profil personnalisé → offre → appel Calendly, dans [`recomp/`](recomp/).
Mode d'emploi (photo avant/après, textes, mise en ligne Netlify) : [`recomp/README.md`](recomp/README.md).

## Test « Diagnostic » 💜

Quiz 3 objectifs (gras / muscle / fessiers) → diagnostic sur 3 piliers → preuve → qualification → offres 6 ou 3 mois → appel Calendly, dans [`diagnostic/`](diagnostic/).
Mode d'emploi (photos, textes, prix, mise en ligne Netlify) : [`diagnostic/README.md`](diagnostic/README.md).

## Guide « Séance fessiers » 🍑💜

Guide d'entraînement offert (à envoyer en DM aux abonnées qui commentent), dans [`seance-fessiers/`](seance-fessiers/) :
auto-diagnostic, 4 règles de l'hypertrophie, séance complète (séries à cocher, charges enregistrées, minuteur de repos),
progression sur 4 semaines, transformations, présentation de Marie et appel à l'action coaching (Calendly + Instagram).
Les exercices se modifient en haut du `<script>` de `seance-fessiers/index.html` (tableau `EXERCICES`).
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/seance-fessiers/`

## Guide « HIP THRUST » 🍑💜

Guide offert envoyé en DM aux abonnées qui commentent **HIP THRUST** (reel « masseuses à leur compte qui sautent leur séance »),
dans [`hip-thrust/index.html`](hip-thrust/index.html) : auto-diagnostic en 5 signes, 5 erreurs sur le hip thrust avec un test express
pour chacune, séance 30 minutes pour les journées qui débordent, carnet de charge (enregistré sur le téléphone), mini-diagnostic noté sur 6,
résultats clientes, accompagnement et réservation du diagnostic offert (Calendly). Bouton « Télécharger ce guide en PDF » en bas de page.
Les liens (Calendly, Instagram, lien de ta vidéo sur les erreurs) se modifient en haut du `<script>` (`CONFIG`).
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/hip-thrust/`

## Ressource post-R1 « Tu avances à l'aveugle » 💜

Page à envoyer aux prospects qui n'ont pas pris le R2 après le R1, dans [`a-l-aveugle/index.html`](a-l-aveugle/index.html).
Ce n'est pas une séance de plus : elle brise les croyances. Test de précision (structure / ciblage / diète, 9 questions),
compteur des séances déjà faites « sans boussole », 8 croyances à retourner (« ça brûle donc ça travaille », « healthy suffit »,
« c'est génétique »…), comparaison « à l'aveugle / pilotée », objections post-appel et réservation du R2.
Bouton « Copier mon résultat » : la prospect t'envoie son score en DM, ton R2 démarre de là.
Lien personnalisé avec le prénom : `https://marieugc.github.io/landing-impact/a-l-aveugle/?p=Sarah`
Liens (Calendly, Instagram), questions et croyances se modifient en haut du `<script>` (`CONFIG`, `QUESTIONS`, `CROYANCES`).

## Formation coach « GluteLab » 🍑⚡

Formation interactive pour coachs (hypertrophie des fessiers, evidence-based), en un seul fichier :
[`formation-coach-fessiers/index.html`](formation-coach-fessiers/index.html). 7 modules + règles d'or, bibliothèque
d'exercices filtrable, techniques d'intensité, périodisation (graphique Chart.js), programmes complets, calculateur
de volume, générateur de séance, quiz et checklist. Progression sauvegardée dans le navigateur, version imprimable (PDF).
Toutes les données (exercices, techniques, repères de volume, programmes, quiz) sont dans le premier `<script>` du fichier.
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/formation-coach-fessiers/`

## Générateur de contenu « Booty Flow » 🎬

Outil Claude Code (commandes slash + prompts Markdown) qui transforme les transcriptions d'appels de closing en scripts
de Reels / Shorts, dans [`booty-flow-contenu/`](booty-flow-contenu/). Mode d'emploi : [`booty-flow-contenu/CLAUDE.md`](booty-flow-contenu/CLAUDE.md).
Les transcriptions et analyses réelles ne sont jamais versionnées (`.gitignore`).

## Générateur de diètes « Booty Flow » 🥗💜

Logiciel de création des plans alimentaires des élèves (macros calculées, 3 variantes par repas, verrouillage,
liste de courses, export PDF, sauvegarde). Code source et mode d'emploi : [`generateur-dietes/`](generateur-dietes/README.md).
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/dietes/` (les données restent dans ton navigateur).

## Programme élève (éditeur + PDF) 💜

Programme d'entraînement personnalisé au style Booty Flow (fond violet néon + logo), dans
[`programme-eleve/index.html`](programme-eleve/index.html). Bouton « Modifier le programme » : clique sur un texte
pour le changer, colle un lien vidéo de démo sous chaque exercice (bouton « ▶ Voir la démo », cliquable aussi dans le PDF), ajoute / supprime / déplace des exercices, supersets (5a + 5b) et séances. « Télécharger en PDF »
ouvre l'impression (choisir « Enregistrer en PDF », arrière-plans activés). « Sauvegarder (fichier) » / « Ouvrir une
sauvegarde » pour garder un programme par élève. « Mes programmes » : retrouve, ouvre, duplique ou supprime chaque programme créé (enregistrés dans le navigateur). Lien direct `programme-eleve/?eleve=fanny` : charge `programme-eleve/programmes/programme-fanny.json` à la place du programme de Fanny enregistré (après confirmation). « 📝 Coller l'entraînement » sur chaque séance : colle le texte du jour, la séance et la semaine type sont remises en page. « Nouveau programme (coller un texte) » : colle le texte de l'entraînement tel qu'il est écrit (une séance par paragraphe, un exercice par ligne avec « 4x10 », repos, tempo…) et il est mis en page proprement. « Importer un PDF » lit un programme PDF existant (tableaux
d'exercices, planning de la semaine, paragraphes) et le met en page ; un PDF exporté par l'outil est relu à l'identique. Exemples générés : `programme-eleve/Programme-Anais-BootyFlow.pdf` et `programme-eleve/Programme-Fanny-BootyFlow.pdf` (sauvegarde à rouvrir dans l'outil : `programme-eleve/programmes/programme-fanny.json`).

## Dossier BC5 CQP · Jamet Sporting Club 📊

Dossier BC5 (stratégie commerciale) du stage au Jamet Sporting Club, mis en page de façon interactive :
planning filtrable, simulateur de tarifs, zone de chalandise, SWOT, objectifs SMART, argumentaires et objections.
Bouton « Tout afficher · PDF » puis « Télécharger en PDF » pour la version à rendre. Fichier : [`dossier-bc5/index.html`](dossier-bc5/index.html).
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/dossier-bc5/`

## Kit de démarrage « Bilan postural » 🧍‍♀️💜

Document interactif à envoyer à chaque nouvelle élève, dans [`bilan-postural/index.html`](bilan-postural/index.html) :
installation du téléphone (schéma), 4 photos de posture (face, dos, 2 profils) et 9 tests de mobilité expliqués pas à pas
avec un schéma chacun (squat bras tendus, flexion avant + test d'Adams, genou au mur, test de Thomas, rotations de hanche,
bras dos au mur, mains dans le dos, squat sur une jambe, pont fessier une jambe) + auto-test diastasis facultatif,
carte du corps cliquable pour les douleurs.
Sous chaque test, l'élève dépose ses photos / vidéos (allégées automatiquement) et note son ressenti et ses mesures.
Tout reste enregistré sur son téléphone tant qu'elle n'a pas envoyé. Si l'envoi échoue : « Plan B » (partage WhatsApp / DM + récap écrit).

- **À faire une seule fois** : copier-coller [`supabase/bilan-postural.sql`](supabase/bilan-postural.sql) dans Supabase › SQL Editor › Run.
  Les élèves n'ont pas besoin de compte pour envoyer ; seule la coach peut lire les bilans.
- Lien élève (prénom pré-rempli) : `https://marieugc.github.io/landing-impact/bilan-postural/?p=Sarah`
- **Espace coach** (connexion avec le compte coach de l'app) : `https://marieugc.github.io/landing-impact/bilan-postural/?coach`
  → liste des bilans reçus, photos et vidéos, réponses, grille de lecture de chaque test, bouton « Copier le lien » pour une nouvelle élève.
- Les tests (textes, consignes, repères, ce que tu observes) se modifient en haut du `<script>` (`TESTS`).

## Routine dos douce 🌙💜

Routine de mobilité douce (6 exercices, 5-6 min, matin et soir) pour les élèves qui ont mal au bas du dos,
dans [`routine-dos/index.html`](routine-dos/index.html) : consignes, lien vers la vidéo de chaque exercice,
cases à cocher avec anneau de progression (remis à zéro chaque jour), onglets Matin / Soir, minuteurs intégrés,
et règles d'or.

- Lien élève (prénom pré-rempli) : `https://marieugc.github.io/landing-impact/routine-dos/?p=Audrey`
- Les exercices (textes, dosages, liens vidéo Drive) se modifient en haut du `<script>` (`EX`).
