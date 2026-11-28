# Pilotage Booty Flow 📈

Outil business de Marie, **à part de l'app de coaching** (aucun lien avec l'espace élève ni avec l'espace coach de l'app).
Même direction artistique, même projet Supabase : tu te connectes avec ton compte coach. Il s'installe sur l'écran d'accueil
comme une app (Safari › Partager › Sur l'écran d'accueil).

Adresse : `https://marieugc.github.io/landing-impact/pilotage/`

Objectif de départ : 15 000 € de CA par mois avec une offre à 1 800 € sur 6 mois, soit 9 clientes (modifiable dans Réglages).
Aucun chiffre n'est inventé : tout vient de ce que tu saisis ; quand il manque des données, l'écran te dit quoi remplir.

## Ce qu'il y a dedans

- **Ma journée** : date du jour pré-remplie, compteurs + / − (conversations DM ouvertes, qualifiées, relances, mots-clés commentés, abonnés gagnés, contenus postés). Chaque toucher est enregistré. Choisis une autre date pour corriger un jour passé.
- **Appels** : une fiche par R1 ou R2 (source, contenu d'origine relié à l'onglet Contenus, présente, résultat, montant, problématique, objection, lien Drive / Fathom, transcript collé, ce que tu as appris). Recherche, filtres, **import CSV**.
- **Contenus** : une fiche par contenu (type, format, hook, mot-clé, vues, abonnés, commentaires, DM, enregistrements, partages). Les R1 sont comptés automatiquement à partir des appels reliés. **Import CSV**.
- **Tableau de bord** : tunnel semaine / mois (conversations DM → R1 réservés → R1 honorés → R2 → ventes → CA) avec les taux, comparés à la période précédente et à l'objectif ; **calcul à l'envers** (R1, conversations par jour, setters nécessaires avec tes vrais taux) ; **goulot d'étranglement** ; **3 meilleures semaines** et ce qui les distingue ; performance par source et par contenu ; objections ; CA du mois et ce qu'il reste à signer ; décisions en retard. Le dimanche : bannière « Ton point de la semaine t'attend ».
- **Analyses** : « Analyse ma semaine » et « Analyse mon mois » envoient les données de la période à Claude par la fonction Supabase `analyse-pilotage`. Réponse : tes chiffres, le goulot, ce qu'il faut reproduire, ce qu'il faut ajuster, les objections à travailler, une décision avec échéance. Tout est gardé dans l'historique.
- **Décisions** : décision, pourquoi, échéance, statut, ce que ça a donné. Ajout en un clic depuis une analyse. « Recruter une setter » est là au départ.
- **Réglages** : objectif de CA, prix de l'offre, capacité d'une setter (40 conversations / jour), semaines prises en compte pour les taux réels, taux cibles facultatifs.

## À faire une seule fois

1. **La base** : Supabase › SQL Editor › New query › colle tout [`supabase/pilotage.sql`](../supabase/pilotage.sql) › Run.
   Relançable sans risque. Toutes les tables sont réservées au compte coach.
2. **La clé API Claude** : [console.anthropic.com](https://console.anthropic.com) › API Keys › Create Key, copie la clé (`sk-ant-…`).
   Puis Supabase › **Edge Functions › Secrets** › Add new secret : nom `ANTHROPIC_API_KEY`, valeur = ta clé.
   ⚠️ Jamais dans `pilotage/js/config.js` ni ailleurs dans GitHub : elle reste uniquement dans les secrets Supabase.
3. **La fonction** : Supabase › Edge Functions › Deploy a new function › **Via Editor**, nom exact `analyse-pilotage`,
   deux fichiers copiés depuis [`supabase/functions/analyse-pilotage/`](../supabase/functions/analyse-pilotage/) (`index.ts` et `prompt.ts`) › **Deploy**.
   Laisse **« Verify JWT » activé** : seule la coach connectée peut l'appeler.
   (Avec la CLI : `supabase functions deploy analyse-pilotage` puis `supabase secrets set ANTHROPIC_API_KEY=sk-ant-…`.)

Modèle : Claude Opus 5.5 (`claude-opus-5-5`, en haut de `prompt.ts`). Chaque analyse coûte quelques centimes sur ton compte API Claude.
Sans Supabase (lignes vides dans `js/config.js`), l'outil tourne en démo dans le navigateur, sans l'analyse par Claude.

## Import CSV

Dans ton tableur : Fichier › Télécharger › CSV. Première ligne = noms des colonnes
(date, prénom, type, source, contenu, présente, résultat, montant, objection… pour les appels ;
date, lien, type, format, hook, vues… pour les contenus). Les noms approchants et les dates `2026-11-28` ou `28/11/2026`
sont reconnus, les lignes déjà présentes ignorées. Un modèle vide se télécharge dans la fenêtre d'import.

## Tests

```bash
node --test pilotage/tests/calcul.test.mjs supabase/tests/analyse-pilotage.test.ts
```
