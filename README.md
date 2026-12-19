# landing-impact
page de vente ugc pixel

## App Booty Flow (PWA)

L'application de coaching (espace élève + espace coach) est dans le dossier [`app/`](app/).
Pour la mettre en ligne pas à pas, suis le [**GUIDE.md**](GUIDE.md).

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
sauvegarde » pour garder un programme par élève. « Mes programmes » : retrouve, ouvre, duplique ou supprime chaque programme créé (enregistrés dans le navigateur). Lien direct `programme-eleve/?eleve=fanny` : charge `programme-eleve/programmes/programme-fanny.json` : s'il existe déjà un programme de Fanny avec le même titre, il est remplacé (après confirmation), sinon il est ajouté à côté de ses autres programmes (ex. `?eleve=lyvie` ajoute la semaine à 5 gardes de Lyvie sans toucher à son programme habituel). « 📝 Coller l'entraînement » sur chaque séance : colle le texte du jour, la séance et la semaine type sont remises en page. « Nouveau programme (coller un texte) » : colle le texte de l'entraînement tel qu'il est écrit (une séance par paragraphe, un exercice par ligne avec « 4x10 », repos, tempo…) et il est mis en page proprement. « Importer un PDF » lit un programme PDF existant (tableaux
d'exercices, planning de la semaine, paragraphes) et le met en page ; un PDF exporté par l'outil est relu à l'identique. Exemples générés : `programme-eleve/Programme-Anais-BootyFlow.pdf` et `programme-eleve/Programme-Fanny-BootyFlow.pdf` (sauvegarde à rouvrir dans l'outil : `programme-eleve/programmes/programme-fanny.json`).

## Script de l'oral CQP · BC4, BC3, BC5 🎤

Script de l'oral (1 h : 45 min d'exposé + 15 min d'entretien), dans [`oral-cqp/index.html`](oral-cqp/index.html) :
texte à dire bloc par bloc (BC4 projet Booty Flow, BC3 stage au Jamet SC, BC5 analyse commerciale), chrono qui
indique la partie en cours, conseils pour l'entretien et questions pièges du jury avec réponses (dépliables).
Les passages surlignés sont à vérifier ou compléter. Une fois en ligne : `https://marieugc.github.io/landing-impact/oral-cqp/`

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

## Bilan de fin de coaching d'Audrey 💜

Bilan interactif de fin de suivi d'Audrey (pas la compétitrice, entrée le 21 juin 2026), dans
[`bilans/audrey-fin-coaching/index.html`](bilans/audrey-fin-coaching/index.html) :
son avant / après de profil annoté (4 changements à toucher) et un rappel : perte de gras et peau améliorée, mais le volume du fessier prend du temps, donc priorité à l'entraînement en volume sur le fessier, sa progression en charges **chargée en direct depuis l'app** (première charge comparée à la meilleure, exercice par exercice),
la frise du coaching, le point sur sa contracture (feu vert / orange / rouge, lien vers la routine dos)
et un onboarding en 5 étapes pour continuer seule (dos protégé, retour au hip thrust par paliers, progression,
nutrition végane, rituel de suivi) avec cases à cocher et « Mon point du mois » enregistrés sur son téléphone.
À la fin : le mot de la coach et le cadeau de 3 mois de coaching offerts (suite à sa contracture au dos).

- Lien élève : `https://marieugc.github.io/landing-impact/bilans/audrey-fin-coaching/`
  (Audrey se connecte avec les identifiants de son app ; avec ton compte coach, tu vois ses chiffres aussi).
- Aperçu avec des données d'exemple : ajoute `?demo` à la fin du lien.

## Routine dos douce 🌙💜

Routine de mobilité douce (6 exercices, 5-6 min, matin et soir) pour les élèves qui ont mal au bas du dos,
dans [`routine-dos/index.html`](routine-dos/index.html) : consignes, lien vers la vidéo de chaque exercice,
cases à cocher avec anneau de progression (remis à zéro chaque jour), onglets Matin / Soir, minuteurs intégrés,
et règles d'or.

- Lien élève (prénom pré-rempli) : `https://marieugc.github.io/landing-impact/routine-dos/?p=Audrey`
- Les exercices (textes, dosages, liens vidéo Drive) se modifient en haut du `<script>` (`EX`).

## Pilotage Booty Flow 📈 (outil à part)

Ton outil business, **séparé de l'app de coaching**, dans [`pilotage/`](pilotage/) : saisie du jour en 30 secondes, journal d'appels R1 / R2,
contenus, tunnel de vente semaine / mois, calcul à l'envers pour 15 000 € par mois, goulot d'étranglement, meilleures semaines,
analyse par Claude et décisions avec échéance. Connexion avec ton compte coach ; tes élèves n'y ont pas accès.
Mise en route (SQL, clé API Claude, fonction Supabase) : [`pilotage/README.md`](pilotage/README.md).
Une fois GitHub Pages activé : `https://marieugc.github.io/landing-impact/pilotage/`
