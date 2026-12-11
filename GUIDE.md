# Guide Booty Flow : mettre ton app en ligne, étape par étape

Ce guide est fait pour toi même si tu n'as jamais codé. Compte environ **45 minutes** en tout.
Tu n'as rien à installer sur ton ordinateur : tout se fait dans ton navigateur.

---

## Ce qu'il y a dans ton projet

| Dossier / fichier | À quoi ça sert |
|---|---|
| `index.html` (à la racine) | Ta landing page actuelle (pixel Meta + Tally). **On n'y touche pas.** |
| `app/` | Ton application Booty Flow (espace élève + espace coach) |
| `app/js/config.js` | **Le seul fichier que tu devras modifier** (tes clés Supabase) |
| `supabase/schema.sql` | La base de données, à copier-coller une seule fois dans Supabase |

L'app fonctionne en deux modes :

- **Mode démo** (tout de suite) : données fictives, rien n'est envoyé en ligne. Parfait pour tester.
- **Mode réel** (après l'étape 3) : vraies élèves, vraies vidéos, vrais bilans.

---

## Étape 1 : mettre l'app en ligne (GitHub Pages, gratuit)

1. Va sur la page de ton dépôt : **github.com/marieugc/landing-impact**
2. Clique sur **Settings** (l'onglet avec l'engrenage, en haut).
3. Dans le menu de gauche, clique sur **Pages**.
4. Sous « Build and deployment » :
   - **Source** : `Deploy from a branch`
   - **Branch** : choisis `main` et le dossier `/ (root)`, puis **Save**.
5. Attends 1 à 2 minutes et recharge la page : GitHub affiche l'adresse de ton site, par exemple
   `https://marieugc.github.io/landing-impact/`

Ton app est à cette adresse, **avec `app/` à la fin** :

```
https://marieugc.github.io/landing-impact/app/
```

> ⚠️ L'app doit d'abord être sur la branche `main`. Je l'ai mise sur une branche de travail :
> il faut ouvrir puis accepter (« merge ») la pull request. Demande-moi de la créer si tu veux.

---

## Étape 2 : tester la démo

Ouvre l'adresse de ton app sur ton téléphone. En bas de l'écran de connexion, trois boutons :

- **Espace élève (Sarah)** : accueil, nutrition, vidéos, progression, bilan
- **Espace compétitrice (Chloé)** : en plus, l'onglet Posing avec le compte à rebours
- **Espace coach (Marie)** : ton tableau de bord (plus confortable sur ordinateur)

Tu peux tout essayer : envoyer un bilan, corriger une vidéo, modifier un plan nutrition…
Le bouton « Remettre la démo à zéro » efface tes essais.

---

## Étape 3 : brancher la vraie base de données (Supabase, gratuit)

Supabase gère pour toi les **comptes** (e-mail + mot de passe), la **base de données** et le
**stockage des vidéos et photos**. La formule gratuite suffit largement pour démarrer.

### 3a. Créer ton projet

1. Va sur **supabase.com** et crée un compte (tu peux te connecter avec GitHub).
2. Clique sur **New project**.
   - Name : `booty-flow`
   - Database Password : clique sur **Generate** et garde-le dans un endroit sûr
   - Region : **West EU (Paris)** ou **Central EU (Frankfurt)**
3. Clique sur **Create new project** et patiente 2 minutes.

### 3b. Créer les tables

1. Dans le menu de gauche, clique sur **SQL Editor**, puis **New query**.
2. Ouvre le fichier `supabase/schema.sql` de ton dépôt GitHub, clique sur l'icône **Copy**
   (deux petits carrés en haut à droite du fichier).
3. Colle tout dans Supabase, puis clique sur **Run** (en bas à droite).
4. Tu dois voir « Success. No rows returned ». C'est tout bon !

### 3c. Régler les adresses de connexion

1. Menu de gauche : **Authentication** › **URL Configuration**.
2. **Site URL** : colle l'adresse de ton app, par exemple
   `https://marieugc.github.io/landing-impact/app/`
3. **Redirect URLs** : clique **Add URL** et colle la même adresse. **Save**.

> 💡 Facultatif : dans **Authentication › Sign In / Providers › Email**, tu peux décocher
> **Confirm email** si tu ne veux pas que tes élèves aient à cliquer un lien de confirmation.

### 3d. Copier tes clés dans l'app

1. Dans Supabase : **Project Settings** (engrenage en bas à gauche) › **API**
   (ou **Data API** / **API Keys** selon la version).
2. Repère :
   - **Project URL**, qui ressemble à `https://abcdefgh.supabase.co`
   - **anon public key**, un long texte qui commence par `eyJ...`
3. Sur GitHub, ouvre `app/js/config.js`, clique sur le **crayon** (Edit), et remplis :

   ```js
   export const SUPABASE_URL = 'https://abcdefgh.supabase.co';
   export const SUPABASE_ANON_KEY = 'eyJ...ta-longue-clé...';
   ```

4. Clique sur **Commit changes**. Après 1 à 2 minutes, ton app n'est plus en démo.

> 🔒 La clé « anon public » est faite pour être visible : la sécurité est assurée par les règles
> du fichier `schema.sql` (chaque élève ne voit que ses propres données). Par contre,
> **ne mets jamais la clé `service_role`** dans l'app.

### 3e. Devenir coach

1. Ouvre ton app et clique sur **Créer mon compte** avec ton adresse e-mail.
2. Retourne dans Supabase › **SQL Editor** › **New query**, colle cette ligne en mettant TON adresse :

   ```sql
   update public.profiles set role = 'coach' where email = 'ton-adresse@exemple.com';
   ```

3. **Run**. Déconnecte-toi puis reconnecte-toi dans l'app : tu arrives dans l'espace coach. 🎉

---

## Étape 4 : inviter tes élèves

Dans l'espace coach, clique sur **+ Ajouter une élève** puis **Copier le message**, et envoie-le
par SMS, WhatsApp ou Instagram. Ton élève :

1. ouvre le lien,
2. clique sur **Créer mon compte**,
3. apparaît automatiquement dans ta liste « Mes élèves ».

Ensuite, clique sur son nom pour remplir sa fiche : objectif, semaines, jour de bilan (facultatif : sans date, les bilans reviennent automatiquement chaque week-end, à envoyer au plus tard le dimanche),
message du jour, plan nutrition, et « Compétitrice » si elle prépare une compétition (ça active
son onglet Posing).

---

## Étape 5 : installer l'app sur le téléphone

**iPhone (Safari obligatoire)** : ouvre le lien › bouton **Partager** (carré avec une flèche) ›
**Sur l'écran d'accueil** › **Ajouter**.

**Android (Chrome)** : ouvre le lien › menu **⋮** › **Installer l'application**
(ou le bouton « Installer l'app sur mon téléphone » en bas de l'accueil).

L'icône Booty Flow apparaît alors comme une vraie app, en plein écran.

---

## Étape 6 : rappels de bilan sur le téléphone (notifications)

Le bilan se fait **chaque week-end, le samedi ou le dimanche** : la date se met à jour toute seule, tu n'as rien à régler.
Les élèves reçoivent une notification **le dimanche à 18 h** si elles n'ont envoyé leur bilan ni le samedi ni le dimanche,
et **le lundi à 9 h** s'il n'est toujours pas arrivé. Chaque élève les active une fois avec le bouton
« Activer les rappels » sur son accueil (sur iPhone : app installée sur l'écran d'accueil, iOS 16.4 ou plus).

À faire une seule fois dans Supabase :

1. **Table** : relance `supabase/schema.sql` dans SQL Editor (elle crée la table `abonnements_push`).
2. **Secrets** : Edge Functions › Secrets › ajoute ces 4 secrets (les valeurs t'ont été données à part,
   ne les mets jamais dans GitHub) : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
   (`mailto:` suivi de ton adresse e-mail) et `RAPPELS_SECRET`.
3. **Fonction** : Edge Functions › Deploy a new function › Via Editor. Nomme-la `rappels-bilans`,
   crée deux fichiers en copiant `supabase/functions/rappels-bilans/index.ts` et `webpush.ts`, puis Deploy.
   Dans les réglages de la fonction, **désactive « Verify JWT »** (elle est protégée par `RAPPELS_SECRET`).
4. **Programmation** : copie `supabase/rappels.sql` dans SQL Editor, remplace `TON-SECRET-RAPPELS`
   par la valeur de `RAPPELS_SECRET`, puis Run.
5. **Essai** : active les rappels sur un téléphone (compte élève), puis lance la requête d'essai
   en bas de `supabase/rappels.sql`. Une notification « Les notifications fonctionnent ! » doit arriver.

Dans la fiche de chaque élève (onglet Suivi), tu vois si elle a activé les rappels.

### Tes notifications de coach

Tu reçois une notification à chaque **nouveau message**, **bilan**, **vidéo à corriger** (mouvement ou posing)
et quand une élève **note ses charges** (une seule par séance). Un toucher ouvre le bon écran.

1. Redéploie la fonction `rappels-bilans` avec la dernière version de `index.ts` (Edge Functions ›
   rappels-bilans › Code : colle le nouveau fichier, puis Deploy).
2. Copie `supabase/notifications-coach.sql` dans SQL Editor, remplace `TON-SECRET-RAPPELS`
   par la valeur de `RAPPELS_SECRET`, puis Run.
3. Sur ton tableau de bord coach, clique **« Activer les notifications »**, sur chaque appareil
   où tu veux être prévenue (iPhone : app installée sur l'écran d'accueil ; Mac : Safari ou Chrome).

### Les notifications de tes élèves quand tu leur réponds

Tes élèves sont prévenues quand tu leur **écris**, **corriges une vidéo** (mouvement ou posing),
leur **envoies une vidéo** ou **commentes leur bilan** (une seule fois par bilan ou par vidéo).
Copie `supabase/notifications-eleves.sql` dans SQL Editor, puis Run (après `notifications-coach.sql`).
Chaque élève active les notifications une fois depuis son accueil (même bouton que les rappels de bilan).

Si ta fonction s'appelle autrement que `rappels-bilans` (par exemple `rappels-bilans-`), mets son
adresse exacte dans les fichiers SQL avant de les lancer.

### Durée du coaching (jauge « Semaine X sur Y » de l'accueil)

Copie `supabase/debut-coaching.sql` dans SQL Editor, puis Run (une seule fois). Le tableau affiché à la fin
dit « OK » pour chaque élève mise à jour ; pour une ligne « INTROUVABLE » ou « PLUSIEURS FICHES », ouvre
sa fiche et renseigne **Entrée en coaching** et **Durée**. Ensuite la semaine avance toute seule, et ton
tableau de bord t'alerte 14 jours avant la fin de chaque coaching puis quand il est terminé.

## Étape 7 : Booty Flow App (abonnement Systeme.io à 49,90 €/mois)

Trois formules : **Personnalisé** et **Autonomie** (coaching, bilan chaque semaine ou une fois par mois)
et **App** (abonnement autonome payé sur Systeme.io). Tes élèves actuelles passent en Personnalisé, sans
aucun changement pour elles. Les nouveaux comptes créés avec « Créer mon compte » attendent ta validation
(encart « À valider » dans Mes élèves, où tu choisis leur formule).

### 7a. Mettre à jour la base (dans cet ordre)

1. **Sauvegarde** : SQL Editor › colle `supabase/sauvegarde.sql` › Run.
2. **Fusionne** la pull request de la mise à jour sur GitHub (l'app se met à jour en 1 à 2 minutes).
3. SQL Editor › colle `supabase/formules.sql` › Run.
4. SQL Editor › colle `supabase/webhook-systemeio.sql` › Run.
   Puis, dans cet ordre, `supabase/programmes-app.sql` (questionnaire et programmes),
   `supabase/nutrition-app.sql` (calculateur nutrition) et `supabase/suivi-app.sql` (pesées et ajustement automatique).
5. Edge Functions › `rappels-bilans` › Code : colle la nouvelle version de `index.ts` › Deploy
   (bilan mensuel pour Autonomie, pas de rappel de bilan pour les abonnées App).

### 7b. L'e-mail de bienvenue

1. **Envoi des e-mails avec ton adresse Hostinger** (l'envoi intégré de Supabase est très limité) :
   Supabase › Authentication › Emails › **SMTP Settings** › active « Enable Custom SMTP » :

   | Champ | Valeur |
   |---|---|
   | Sender email | ton adresse Hostinger (ex. `contact@tondomaine.fr`) |
   | Sender name | `Marie · Booty Flow` |
   | Host | `smtp.hostinger.com` |
   | Port | `465` |
   | Username | ton adresse Hostinger complète |
   | Password | le mot de passe de cette boîte mail |

   Puis Authentication › **Rate Limits** › « Rate limit for sending emails » : monte à 100 par heure si besoin.
   Dans Hostinger (hPanel › Emails), vérifie que SPF, DKIM et DMARC sont actifs (sinon l'e-mail risque d'arriver en spam).
2. Authentication › Emails › **Invite user** : objet `Bienvenue dans Booty Flow App 💜 Crée ton mot de passe`,
   et dans le corps, colle le contenu de `supabase/emails/bienvenue-app.html`.
3. Authentication › Sign In / Providers › Email › **Email OTP Expiration** : mets `86400` (le lien reste valable 24 h).

### 7c. La fonction qui reçoit les paiements (webhook)

1. Choisis ton **jeton secret** : SQL Editor › `select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');` › Run, et copie le résultat.
2. Edge Functions › **Secrets** › ajoute :

   | Nom | Valeur |
   |---|---|
   | `SYSTEMEIO_WEBHOOK_SECRET` | le jeton secret de l'étape 1 |
   | `SYSTEMEIO_OFFER_ID` | l'identifiant de ton offre Booty Flow App dans Systeme.io |
   | `SYSTEMEIO_FILTRE_IP` | `oui` (mets `non` seulement pendant les essais de 7d) |
   | `APP_URL` | `https://marieugc.github.io/landing-impact/app/` |

3. Edge Functions › Deploy a new function › Via Editor › nom **`webhook-systemeio`**, deux fichiers :
   `index.ts` et `traitement.ts` (copiés depuis `supabase/functions/webhook-systemeio/`) › Deploy.
   Dans ses réglages, **désactive « Verify JWT »** (elle est protégée par le jeton secret).
4. Dans **Systeme.io** › Paramètres › Webhooks › Créer : colle cette adresse (avec TON jeton à la fin) et coche
   « New sale » et « Sale canceled » :

   ```
   https://ubenkqedyjrdeyetzzet.supabase.co/functions/v1/webhook-systemeio?secret=TON-JETON-SECRET
   ```

5. Dans `app/js/config.js`, remplis `CALENDLY_URL`, `SYSTEMEIO_ESPACE_CLIENT_URL` et `PAGE_VENTE_APP_URL`.

### 7d. Tester sans payer

Copie les blocs de `supabase/tests/simuler-webhooks.sql` dans SQL Editor, un par un (le fichier explique
ce qui doit se passer à chaque bloc) : achat, doublon, résiliation, fin d'accès, réabonnement.
Chaque webhook reçu apparaît dans l'espace coach › partie **Abonnées Booty Flow App › Journal Systeme.io**,
avec son contenu brut (clique sur une ligne).

> 🔎 **Après le premier vrai achat** : ouvre le journal et vérifie que la ligne est « Traité ».
> Si elle est « Ignoré » ou « Erreur », envoie-moi le contenu brut : j'adapte la lecture des données.
> Fais de même au **premier renouvellement mensuel** (environ un mois après) pour vérifier qu'il prolonge bien l'accès.
> Si la ligne est « Refusé » (adresse IP non autorisée), mets `SYSTEMEIO_FILTRE_IP` à `non` et préviens-moi.

## Ce que fait l'app

**Espace élève (téléphone)**
- **Accueil** : objectif et avancement, prochain bilan, vidéos corrigées, ton message du jour
- **Plan personnalisé › Training** : le programme d'entraînement en cours (fichier PDF / image / Excel à ouvrir ou télécharger, consignes, lien), et les programmes précédents
- **Plan personnalisé › Nutrition** : calories, macros, repas de la journée, dernier ajustement, plan PDF
- **Mouvement** : la **Vidéothèque** (tes vidéos d'explication, par catégorie, avec badge « Nouveau ») et **Mes corrections** (envoi de vidéos d'exercice et tes corrections)
- **Posing** (compétitrices seulement) : compte à rebours, poses imposées, checklist jour J, envoi de posing
- **Chat** : discussion privée avec la coach, en messages écrits ou vocaux (bouton micro)
- **Progrès** : courbe de poids, mensurations, **suivi des charges par exercice** (courbe, record, historique), photos avant/après, formulaire de bilan hebdo (avec 5 curseurs de 1 à 10 : difficulté des entraînements, énergie, récupération, sommeil, motivation)

**Espace coach (ordinateur ou téléphone)**
- **Mes élèves** : chiffres clés et liste avec statut automatique (vidéo à corriger, bilan reçu, bilan en retard, à jour)
- **Fiche élève** : suivi, plan nutrition, vidéos, bilans (avec photos, écarts, état de la semaine et courbe de forme globale), charges de musculation, compétition
- **Vidéos à corriger** : les vidéos de mouvement en attente (avec les photos jointes par l'élève), avec un retour écrit, un vocal, des photos et/ou une vidéo de correction (fichier de 50 Mo max, ou lien YouTube non répertoriée qui s'affiche directement chez l'élève)
- **Compétitrices** : bouton « Envoyer une vidéo de posing » pour envoyer ta propre vidéo (démonstration…) à une compétitrice, qui la voit en haut de son onglet Posing avec une pastille ; les vidéos de **posing à corriger** (même réponse possible : écrit, vocal, vidéo ; pastille dans le menu quand il y en a), puis la compétition de chacune
- **Bilans**, **Plans nutrition** : vues d'ensemble
- **Répondre à un bilan** : sur chaque bilan, bouton « Répondre au bilan » pour envoyer un message écrit, un vocal et des photos (avant / après, comparaisons). L'élève le voit dans Progrès › Mes bilans, avec une notification
- **Nutrition › PDF** : en choisissant un PDF (texte, pas un scan), l'app lit les calories et macros et remplit les cases ; les calories se recalculent aussi d'après les macros (4/4/9)
- **Fiche élève › Training** : dépose le programme de chaque élève (fichier, lien Google Drive ou consignes écrites). Le dernier ajouté devient son « programme en cours » et elle voit un badge « Nouveau »
- **Vidéothèque** : ajoute, modifie ou supprime tes vidéos d'explication (fichier de 50 Mo max, ou lien YouTube / Vimeo). Tes élèves voient un badge « Nouveau », une pastille sur l'onglet Mouvement et une notification dans l'app. Pour renommer cette partie, change `NOM_VIDEOTHEQUE` dans `app/js/config.js`
- **Messages** : une conversation par élève (texte, vocaux, photos via le bouton appareil photo ; les liens collés deviennent cliquables), avec le nombre de messages non lus dans le menu ; bouton « Écrire » sur chaque fiche élève
- **Suivi des charges** : pour chaque élève, dernière séance, exercices suivis, records de la semaine et meilleure progression ; un clic ouvre le détail par exercice

---

## Questions fréquentes

**Les vidéos rament ?** Depuis la version 28, chaque vidéo envoyée (par une élève ou par toi) est allégée
automatiquement sur le téléphone avant l'envoi : 720p, environ 2 Mb/s, format qui démarre tout de suite.
Une vidéo de 40 Mo passe en général sous 5 Mo. Les vidéos envoyées avant restent lourdes : demande de les renvoyer
si besoin. L'option payante de Supabase donne plus d'espace, mais ne rend pas une vidéo trop lourde plus rapide à lire.


**Combien ça coûte ?** GitHub Pages et Supabase sont gratuits. La formule gratuite de Supabase
offre 1 Go de stockage : les vidéos sont limitées à 50 Mo chacune. Quand tu auras beaucoup
d'élèves, la formule Pro de Supabase (environ 25 $/mois) passe à 100 Go.

**Une élève a oublié son mot de passe ?** Elle clique sur « Mot de passe oublié ? » sur l'écran
de connexion et reçoit un lien par e-mail.

**Je veux changer une couleur ou un texte ?** Les couleurs sont en haut de `app/css/styles.css`.
Les textes sont dans `app/js/eleve.js` (élève) et `app/js/coach.js` (coach). Tu peux aussi
simplement me demander !

**Une nouvelle fonction a été ajoutée à la base de données (ex. : suivi des charges) ?**
Si tu avais déjà fait l'étape 3b, refais-la simplement : recopie tout `supabase/schema.sql`
dans le SQL Editor et clique sur **Run**. Tes données existantes ne sont pas effacées.

**Le bouton micro ne marche pas ?** La première fois, le téléphone demande l'autorisation
d'utiliser le micro : il faut accepter. Si elle a été refusée : sur iPhone, Réglages › Safari ›
Micro ; sur Android, appuyer sur le cadenas à côté de l'adresse › Autorisations › Micro.

**J'ai modifié l'app mais je vois l'ancienne version sur mon téléphone ?** Ferme complètement
l'app et rouvre-la (parfois deux fois) : elle se met à jour toute seule.
