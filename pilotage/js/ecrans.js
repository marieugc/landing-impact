// PILOTAGE — outil business de la coach (à part de l'app de coaching) : saisie du jour, journal d'appels,
// contenus, tableau de bord (tunnel, calcul à l'envers, goulot, meilleures semaines…), analyses par Claude, décisions.
// Calculs : calcul.js · Données : donnees.js · Base : supabase/pilotage.sql
import { MODE, pilotage } from './donnees.js';
import { VERSION } from './config.js';
import { esc, icone, dateCourte, dateAvecJour, nombre, badge, toast, fenetre, fermerFenetre, pendant } from './ui.js';
import {
  COMPTEURS, SOURCES, RESULTATS, TYPES_CONTENU, FORMATS, STATUTS_DECISION, ETAPES, SEMAINES_PAR_MOIS,
  dateLocale, plusJours, jourSemaine, periodeSemaine, periodeMois, periodePrecedente, periodeReference, dansPeriode,
  tunnel, comparer, calculEnvers, goulot, meilleuresSemaines, performanceSources, performanceContenus, performanceParGroupe,
  classementObjections, caDuMois, decisionsEnRetard, decisionOuverte, ventesObjectifMois, estPresente, r1DuContenu,
  preparerImportAppels, preparerImportContenus, MODELE_CSV_APPELS, MODELE_CSV_CONTENUS, construireDonneesAnalyse
} from './calcul.js';

const VERT = '#7FE0B8';
const ORANGE = '#FFB86B';
const GRIS = '#BCA8DE';
const ONGLETS = [
  ['tableau', 'Tableau de bord'], ['jour', 'Ma journée'], ['appels', 'Appels'], ['contenus', 'Contenus'],
  ['decisions', 'Décisions'], ['analyses', 'Analyses'], ['reglages', 'Réglages']
];
const COULEUR_RESULTAT = { signee: VERT, r2_pose: '#E3C8FF', a_relancer: ORANGE, pas_interessee: GRIS, pas_venue: GRIS };

// ───────────── Petits outils ─────────────
const aujourdhui = () => dateLocale();
const pct = (x, dec = 0) => (x == null ? '—' : `${nombre(x * 100, dec)} %`);
const euros = (v) => `${nombre(v || 0, 0)} €`;
const num = (v) => (v === '' || v == null ? null : Number(v));
const texte = (v) => (String(v ?? '').trim() || null);
const signe = (v, unite = '') => (v > 0 ? `+${nombre(v, 1)}${unite}` : v < 0 ? `−${nombre(-v, 1)}${unite}` : `=${unite ? '' : ''}`);
const options = (dict, valeur, vide) => (vide !== undefined ? `<option value="">${esc(vide)}</option>` : '')
  + Object.entries(dict).map(([v, t]) => `<option value="${esc(v)}"${v === valeur ? ' selected' : ''}>${esc(t)}</option>`).join('');
const libelleSource = (s) => SOURCES[s] || 'Source non renseignée';
const libelleContenu = (c) => `${dateCourte(c.date)} · ${c.sujet || c.lien || 'Sans titre'}`;
const lienOk = (v) => !v || /^https?:\/\/\S+$/i.test(v);
const titrePeriode = (p) => (p.type === 'mois'
  ? new Date(`${p.debut}T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  : `du ${dateCourte(p.debut)} au ${dateCourte(p.fin)}`);

async function toutCharger() {
  const [reglages, jours, appels, contenus, decisions, analyses] = await Promise.all([
    pilotage.getReglages(), pilotage.listJours(), pilotage.listAppels(), pilotage.listContenus(),
    pilotage.listDecisions(), pilotage.listAnalyses()
  ]);
  return { reglages, jours, appels, contenus, decisions, analyses };
}

function sousMenu(actif, retard) {
  return `<nav class="sous-menu" aria-label="Pilotage">${ONGLETS.map(([cle, libelle]) =>
    `<a href="#/${cle}" class="filtre${cle === actif ? ' actif' : ''}"${cle === actif ? ' aria-current="page"' : ''}>${libelle}${cle === 'decisions' && retard ? ` <span class="compteur" aria-label="${retard} en retard">${retard}</span>` : ''}</a>`).join('')}</nav>`;
}
let enRetard = 0;
function rendre(racine, profil, onglet, contenu, action = '') {
  racine.innerHTML = `<div class="outil">
    ${MODE === 'demo' ? '<div class="bandeau-demo">Mode démo : rien n\'est envoyé en ligne, tout reste dans ce navigateur.</div>' : ''}
    <header class="outil-tete">
      <div><div class="surtitre">BOOTY FLOW · MON BUSINESS</div><h1>Pilotage</h1></div>
      <div class="outil-actions">${action}<img src="img/banniere.jpg" alt="Booty Flow" class="outil-logo">
        <button class="bouton-icone deconnexion" id="deconnexion" aria-label="Se déconnecter" title="Se déconnecter">${icone('sortie', 20)}</button></div>
    </header>
    ${sousMenu(onglet, enRetard)}
    ${contenu}
    <p class="version">Pilotage Booty Flow · version ${VERSION}</p>
  </div>`;
}

// Bannière du dimanche
function bannierePointSemaine(avecBoutons = false) {
  if (jourSemaine(aujourdhui()) !== 0) return '';
  return `<section class="carte banniere-point">
    <div class="surtitre-carte">ROUTINE DU DIMANCHE</div>
    <div class="titre-carte">Ton point de la semaine t'attend</div>
    <p class="petit">Vérifie que ta saisie du jour et tes appels de la semaine sont à jour, puis lance l'analyse.</p>
    ${avecBoutons
      ? `<button class="bouton-principal" data-analyser="semaine">${icone('progres', 18)}ANALYSE MA SEMAINE</button>`
      : ''}
  </section>`;
}

// ═════════════ Écran principal ═════════════
export async function ecranPilotage(racine, profil, params = []) {
  const onglet = ONGLETS.some(([c]) => c === params[0]) ? params[0] : 'tableau';
  const d = await toutCharger();
  enRetard = decisionsEnRetard(d.decisions, aujourdhui()).length;
  const ecrans = { tableau: ecranTableau, jour: ecranJour, appels: ecranAppels, contenus: ecranContenus, decisions: ecranDecisions, analyses: ecranAnalyses, reglages: ecranReglages };
  await ecrans[onglet](racine, profil, d, params.slice(1));
  racine.querySelectorAll('[data-analyser]').forEach((b) => b.addEventListener('click', () => lancerAnalyse(b.dataset.analyser, b, d)));
}
const recharger = (racine, profil, onglet) => ecranPilotage(racine, profil, [onglet]);

// ═════════════ 1. Ma journée ═════════════
let dateSaisie = null;
function recapSemaine(d, envers) {
  const semaine = tunnel(d.jours, d.appels, periodeSemaine(dateSaisie));
  return `<div class="surtitre-carte">SEMAINE ${titrePeriode(semaine.periode).toUpperCase()}</div>
      <div class="mini-stats">
        <div><strong>${semaine.conversations}</strong><span class="petit">conversations DM${envers.possible ? ` / ${nombre(envers.par_semaine.conversations, 0)} visées` : ''}</span></div>
        <div><strong>${semaine.qualifiees}</strong><span class="petit">qualifiées</span></div>
        <div><strong>${semaine.r1}</strong><span class="petit">R1 réservés${envers.possible ? ` / ${nombre(envers.par_semaine.r1, 0)} visés` : ''}</span></div>
        <div><strong>${semaine.contenus}</strong><span class="petit">contenus postés</span></div>
      </div>`;
}
async function ecranJour(racine, profil, d) {
  const auj = aujourdhui();
  if (!dateSaisie || dateSaisie > auj) dateSaisie = auj;
  const jour = d.jours.find((j) => j.date === dateSaisie) || {};
  const valeurs = Object.fromEntries(COMPTEURS.map((c) => [c.cle, Number(jour[c.cle]) || 0]));
  const envers = calculEnvers(d.reglages, tunnel(d.jours, d.appels, periodeReference(auj, d.reglages.semaines_reference)));
  const derniers = Array.from({ length: 7 }, (_, i) => plusJours(auj, -i));
  rendre(racine, profil, 'jour', `
    <section class="carte carte-jour">
      <div class="ligne-entre">
        <label class="champ-date">Jour<input type="date" id="date-saisie" value="${dateSaisie}" max="${auj}"></label>
        <span class="petit" id="etat-saisie" aria-live="polite">${jour.date ? 'Déjà saisi' : 'Pas encore saisi'}</span>
      </div>
      <div class="compteurs">${COMPTEURS.map((c) => `
        <div class="compteur-jour">
          <span class="compteur-libelle">${c.libelle}</span>
          <div class="plus-moins">
            <button class="bouton-rond" data-moins="${c.cle}" aria-label="Retirer 1 : ${c.libelle}">−</button>
            <input type="number" inputmode="numeric" ${c.cle === 'abonnes' ? '' : 'min="0"'} value="${valeurs[c.cle]}" data-compteur="${c.cle}" aria-label="${c.libelle}">
            <button class="bouton-rond plus" data-plus="${c.cle}" aria-label="Ajouter 1 : ${c.libelle}">+</button>
          </div>
        </div>`).join('')}
      </div>
      <p class="petit">Chaque toucher est enregistré tout de suite. Tu peux choisir un jour passé pour le corriger.</p>
    </section>
    <section class="carte" id="recap-semaine">${recapSemaine(d, envers)}</section>
    <section class="carte">
      <div class="surtitre-carte">7 DERNIERS JOURS</div>
      <div class="liste-jours">${derniers.map((date) => {
        const j = d.jours.find((x) => x.date === date);
        return `<button class="ligne-jour${date === dateSaisie ? ' actif' : ''}" data-jour="${date}">
          <span>${dateAvecJour(date)}</span>
          <span class="petit">${j ? `${j.conversations || 0} DM · ${j.qualifiees || 0} qualif. · ${j.relances || 0} relances · ${j.contenus || 0} contenus` : 'Rien de saisi'}</span>
        </button>`;
      }).join('')}</div>
    </section>`);

  const etat = racine.querySelector('#etat-saisie');
  let attente = null;
  const date = dateSaisie; // figée : changer de jour ne doit jamais écrire ces chiffres sur un autre jour
  const enregistrer = () => {
    clearTimeout(attente);
    etat.textContent = 'Enregistrement…';
    attente = setTimeout(async () => {
      try {
        await pilotage.saveJour(date, { ...valeurs });
        etat.textContent = 'Enregistré ✓';
        d.jours = [...d.jours.filter((j) => j.date !== date), { date, ...valeurs }];
        const recap = racine.querySelector('#recap-semaine');
        if (recap && date === dateSaisie) recap.innerHTML = recapSemaine(d, envers);
      } catch (e) { etat.textContent = 'Non enregistré'; toast(e.message, true); }
    }, 350);
  };
  const changer = (cle, v) => {
    valeurs[cle] = cle === 'abonnes' ? v : Math.max(0, v);
    racine.querySelector(`[data-compteur="${cle}"]`).value = valeurs[cle];
    enregistrer();
  };
  racine.querySelectorAll('[data-plus]').forEach((b) => b.addEventListener('click', () => changer(b.dataset.plus, valeurs[b.dataset.plus] + 1)));
  racine.querySelectorAll('[data-moins]').forEach((b) => b.addEventListener('click', () => changer(b.dataset.moins, valeurs[b.dataset.moins] - 1)));
  racine.querySelectorAll('[data-compteur]').forEach((i) => i.addEventListener('change', () => changer(i.dataset.compteur, Math.round(Number(i.value) || 0))));
  racine.querySelector('#date-saisie').addEventListener('change', (e) => {
    if (!e.target.value) return;
    dateSaisie = e.target.value;
    recharger(racine, profil, 'jour');
  });
  racine.querySelectorAll('[data-jour]').forEach((b) => b.addEventListener('click', () => { dateSaisie = b.dataset.jour; recharger(racine, profil, 'jour'); }));
}

// ═════════════ 2. Journal d'appels ═════════════
const filtresAppels = { q: '', type: '', source: '', resultat: '', periode: '' };
function ligneAppel(a, contenus) {
  const c = a.contenu_id && contenus.find((x) => x.id === a.contenu_id);
  const presente = estPresente(a);
  return `<button class="fiche-ligne" data-appel="${esc(a.id)}">
    <span class="fiche-tete">
      <strong>${esc(a.prenom)}</strong>${badge(a.type, a.type === 'R2' ? VERT : 'var(--accent)')}
      ${a.resultat ? `<span class="statut" style="color:${COULEUR_RESULTAT[a.resultat]}">${RESULTATS[a.resultat]}${a.resultat === 'signee' && a.montant ? ` · ${euros(a.montant)}` : ''}</span>` : `<span class="petit">Résultat à remplir</span>`}
    </span>
    <span class="petit">${dateAvecJour(a.date)} · ${libelleSource(a.source)}${presente === false ? ' · absente' : ''}${c ? ` · ${esc(c.sujet || c.lien || 'contenu')}` : a.contenu_libre ? ` · ${esc(a.contenu_libre)}` : ''}</span>
    ${a.objection ? `<span class="petit">Objection : ${esc(a.objection)}</span>` : ''}
  </button>`;
}
async function ecranAppels(racine, profil, d) {
  const auj = aujourdhui();
  const q = filtresAppels.q.trim().toLowerCase();
  const p = filtresAppels.periode === 'semaine' ? periodeSemaine(auj) : filtresAppels.periode === 'mois' ? periodeMois(auj) : null;
  const visibles = d.appels.filter((a) => (!filtresAppels.type || a.type === filtresAppels.type)
    && (!filtresAppels.source || (a.source || '') === filtresAppels.source)
    && (!filtresAppels.resultat || (filtresAppels.resultat === 'vide' ? !a.resultat : a.resultat === filtresAppels.resultat))
    && (!p || dansPeriode(a.date, p))
    && (!q || [a.prenom, a.problematique, a.objection, a.appris, a.transcript, a.contenu_libre].some((t) => String(t || '').toLowerCase().includes(q))));
  rendre(racine, profil, 'appels', `
    <section class="carte">
      <div class="filtres-appels">
        <input type="search" id="recherche-appels" placeholder="Rechercher (prénom, objection, transcript…)" value="${esc(filtresAppels.q)}" aria-label="Rechercher dans les appels">
        <select data-filtre="type" aria-label="Type"><option value="">R1 et R2</option>${options({ R1: 'R1', R2: 'R2' }, filtresAppels.type)}</select>
        <select data-filtre="source" aria-label="Source"><option value="">Toutes les sources</option>${options(SOURCES, filtresAppels.source)}</select>
        <select data-filtre="resultat" aria-label="Résultat"><option value="">Tous les résultats</option>${options({ ...RESULTATS, vide: 'Résultat à remplir' }, filtresAppels.resultat)}</select>
        <select data-filtre="periode" aria-label="Période"><option value="">Depuis le début</option>${options({ semaine: 'Cette semaine', mois: 'Ce mois-ci' }, filtresAppels.periode)}</select>
      </div>
      <p class="petit">${visibles.length} appel${visibles.length > 1 ? 's' : ''}${visibles.length !== d.appels.length ? ` sur ${d.appels.length}` : ''}</p>
    </section>
    <section class="carte liste-fiches">
      ${visibles.map((a) => ligneAppel(a, d.contenus)).join('') || `<p class="vide">${d.appels.length
        ? 'Aucun appel ne correspond à ta recherche.'
        : "Aucun appel pour le moment. Ajoute ton premier R1 avec « Nouvel appel », ou importe ton tableau actuel (CSV)."}</p>`}
    </section>`,
  `<button class="bouton-contour compact" id="importer">${icone('envoi', 16)}Importer (CSV)</button>
   <button class="bouton-principal compact" id="nouveau">${icone('plus', 18)}NOUVEL APPEL</button>`);

  racine.querySelector('#nouveau').addEventListener('click', () => formulaireAppel(null, d, () => recharger(racine, profil, 'appels')));
  racine.querySelector('#importer').addEventListener('click', () => fenetreImport('appels', d, () => recharger(racine, profil, 'appels')));
  racine.querySelectorAll('[data-appel]').forEach((b) => b.addEventListener('click', () =>
    formulaireAppel(d.appels.find((a) => a.id === b.dataset.appel), d, () => recharger(racine, profil, 'appels'))));
  const recherche = racine.querySelector('#recherche-appels');
  let attente = null;
  recherche.addEventListener('input', () => {
    clearTimeout(attente);
    attente = setTimeout(() => {
      filtresAppels.q = recherche.value;
      ecranAppels(racine, profil, d).then(() => { const r = racine.querySelector('#recherche-appels'); r.focus(); r.setSelectionRange(r.value.length, r.value.length); });
    }, 250);
  });
  racine.querySelectorAll('[data-filtre]').forEach((s) => s.addEventListener('change', () => { filtresAppels[s.dataset.filtre] = s.value; ecranAppels(racine, profil, d); }));
}

function formulaireAppel(a, d, apres) {
  const objections = [...new Set(d.appels.map((x) => x.objection?.trim()).filter(Boolean))];
  const f = fenetre(a ? `Appel · ${a.prenom}` : 'Nouvel appel', `<form class="formulaire">
    <div class="grille-2">
      <label>Date<input type="date" name="date" value="${esc(a?.date || aujourdhui())}" required></label>
      <label>Prénom<input name="prenom" value="${esc(a?.prenom || '')}" required autocomplete="off"></label>
      <label>Type<select name="type">${options({ R1: 'R1', R2: 'R2' }, a?.type || 'R1')}</select></label>
      <label>Source<select name="source">${options(SOURCES, a?.source || '', '— choisir —')}</select></label>
    </div>
    <label>Contenu d'origine<select name="contenu_id"><option value="">${d.contenus.length ? '— aucun / pas dans la liste —' : "— aucun contenu dans l'onglet Contenus —"}</option>
      ${d.contenus.map((c) => `<option value="${esc(c.id)}"${c.id === a?.contenu_id ? ' selected' : ''}>${esc(libelleContenu(c))}</option>`).join('')}</select></label>
    <label>Autre contenu (si pas dans la liste)<input name="contenu_libre" value="${esc(a?.contenu_libre || '')}" placeholder="ex. story du 12/11, live…"></label>
    <div class="grille-2">
      <label>Présente<select name="presente">${options({ oui: 'Oui', non: 'Non' }, estPresente(a || {}) === false ? 'non' : 'oui')}</select></label>
      <label>Résultat<select name="resultat">${options(RESULTATS, a?.resultat || '', '— pas encore —')}</select></label>
    </div>
    <label>Montant signé<span class="avec-unite"><input type="number" name="montant" min="0" step="1" inputmode="decimal" value="${esc(a?.montant ?? '')}"><em>€</em></span></label>
    <label>Problématique<textarea name="problematique" rows="2">${esc(a?.problematique || '')}</textarea></label>
    <label>Objection principale<input name="objection" list="liste-objections" value="${esc(a?.objection || '')}" autocomplete="off">
      <datalist id="liste-objections">${objections.map((o) => `<option value="${esc(o)}">`).join('')}</datalist></label>
    <label>Lien vers l'enregistrement ou le transcript (Drive, Fathom…)<input type="url" name="lien_enregistrement" value="${esc(a?.lien_enregistrement || '')}" placeholder="https://"></label>
    <details class="details-transcript"${a?.transcript ? ' open' : ''}><summary>Coller le transcript (facultatif)</summary>
      <textarea name="transcript" rows="8" placeholder="Colle ici le texte du transcript : il sera lu par l'analyse Claude.">${esc(a?.transcript || '')}</textarea></details>
    <label>Ce que j'ai appris<textarea name="appris" rows="3">${esc(a?.appris || '')}</textarea></label>
    <button class="bouton-principal" type="submit">${a ? 'ENREGISTRER' : "AJOUTER L'APPEL"}</button>
    ${a ? `<button class="lien" type="button" id="supprimer">Supprimer cet appel</button>` : ''}
  </form>`);
  f.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (!lienOk(v.lien_enregistrement.trim())) { toast('Le lien doit commencer par https://', true); return; }
    const data = {
      date: v.date, prenom: v.prenom.trim(), type: v.type, source: v.source || null,
      contenu_id: v.contenu_id || null, contenu_libre: v.contenu_id ? null : texte(v.contenu_libre),
      presente: v.presente === 'oui', resultat: v.resultat || null, montant: num(v.montant),
      problematique: texte(v.problematique), objection: texte(v.objection), lien_enregistrement: texte(v.lien_enregistrement),
      transcript: texte(v.transcript), appris: texte(v.appris)
    };
    if (data.resultat === 'pas_venue') data.presente = false;
    if (data.resultat === 'signee' && !data.montant) { toast('Indique le montant signé.', true); return; }
    await pendant(e.submitter, 'Enregistrement…', () => pilotage.saveAppel(a?.id, data));
    fermerFenetre();
    toast(a ? 'Appel modifié.' : 'Appel ajouté.');
    apres();
  });
  f.querySelector('#supprimer')?.addEventListener('click', async (e) => {
    if (!confirm(`Supprimer l'appel de ${a.prenom} ?`)) return;
    await pendant(e.target, 'Suppression…', () => pilotage.deleteAppel(a.id));
    fermerFenetre();
    toast('Appel supprimé.');
    apres();
  });
}

// ═════════════ 3. Contenus ═════════════
const filtresContenus = { type: '', format: '' };
async function ecranContenus(racine, profil, d) {
  const perf = performanceContenus(d.contenus, d.appels)
    .filter((c) => (!filtresContenus.type || c.type === filtresContenus.type) && (!filtresContenus.format || c.format === filtresContenus.format))
    .sort((a, b) => b.date.localeCompare(a.date));
  const stat = (v, l) => `<span><strong>${v == null || v === '' ? '—' : nombre(v, 0)}</strong> ${l}</span>`;
  rendre(racine, profil, 'contenus', `
    <section class="carte">
      <div class="filtres-appels">
        <select data-filtre="type" aria-label="Type de contenu"><option value="">Tous les types</option>${options(TYPES_CONTENU, filtresContenus.type)}</select>
        <select data-filtre="format" aria-label="Format"><option value="">Tous les formats</option>${options(FORMATS, filtresContenus.format)}</select>
      </div>
      <p class="petit">Les R1 sont comptés automatiquement quand tu relies un appel à ce contenu (✓). Sinon, c'est le chiffre que tu as saisi.</p>
    </section>
    <section class="carte liste-fiches">
      ${perf.map((c) => `<button class="fiche-ligne" data-contenu="${esc(c.id)}">
        <span class="fiche-tete"><strong>${esc(c.sujet || 'Sans sujet')}</strong>${c.type ? badge(TYPES_CONTENU[c.type]) : ''}${c.format ? badge(FORMATS[c.format], GRIS) : ''}</span>
        <span class="petit">${dateAvecJour(c.date)}${c.mot_cle ? ` · mot-clé ${esc(c.mot_cle)}` : ''}</span>
        <span class="stats-contenu">${stat(c.vues, 'vues')}${stat(c.abonnes, 'abonnés')}${stat(c.commentaires, 'mots-clés')}${stat(c.dm, 'DM')}
          <span><strong>${c.r1 == null ? '—' : c.r1}</strong> R1${c.r1_calcule ? ' ✓' : ''}</span>${stat(c.ventes, c.ventes > 1 ? 'ventes' : 'vente')}</span>
      </button>`).join('') || `<p class="vide">${d.contenus.length ? 'Aucun contenu pour ces filtres.' : 'Aucun contenu pour le moment. Ajoute ton dernier reel avec « Nouveau contenu », ou importe ton tableau (CSV).'}</p>`}
    </section>`,
  `<button class="bouton-contour compact" id="importer">${icone('envoi', 16)}Importer (CSV)</button>
   <button class="bouton-principal compact" id="nouveau">${icone('plus', 18)}NOUVEAU CONTENU</button>`);
  racine.querySelector('#nouveau').addEventListener('click', () => formulaireContenu(null, d, () => recharger(racine, profil, 'contenus')));
  racine.querySelector('#importer').addEventListener('click', () => fenetreImport('contenus', d, () => recharger(racine, profil, 'contenus')));
  racine.querySelectorAll('[data-contenu]').forEach((b) => b.addEventListener('click', () =>
    formulaireContenu(d.contenus.find((c) => c.id === b.dataset.contenu), d, () => recharger(racine, profil, 'contenus'))));
  racine.querySelectorAll('[data-filtre]').forEach((s) => s.addEventListener('change', () => { filtresContenus[s.dataset.filtre] = s.value; ecranContenus(racine, profil, d); }));
}

function formulaireContenu(c, d, apres) {
  const r1 = c ? r1DuContenu(c, d.appels) : { calcule: false };
  const champ = (nom, libelle) => `<label>${libelle}<input type="number" name="${nom}" min="0" inputmode="numeric" value="${esc(c?.[nom] ?? '')}"></label>`;
  const f = fenetre(c ? 'Modifier le contenu' : 'Nouveau contenu', `<form class="formulaire">
    <div class="grille-2">
      <label>Date<input type="date" name="date" value="${esc(c?.date || aujourdhui())}" required></label>
      <label>Mot-clé CTA<input name="mot_cle" value="${esc(c?.mot_cle || '')}" autocomplete="off"></label>
      <label>Type<select name="type">${options(TYPES_CONTENU, c?.type || '', '— choisir —')}</select></label>
      <label>Format<select name="format">${options(FORMATS, c?.format || '', '— choisir —')}</select></label>
    </div>
    <label>Sujet ou hook<input name="sujet" value="${esc(c?.sujet || '')}"></label>
    <label>Lien<input type="url" name="lien" value="${esc(c?.lien || '')}" placeholder="https://www.instagram.com/reel/…"></label>
    <div class="grille-3">
      ${champ('vues', 'Vues')}${champ('abonnes', 'Abonnés gagnés')}${champ('commentaires', 'Commentaires mot-clé')}
      ${champ('dm', 'DM générés')}${champ('enregistrements', 'Enregistrements')}${champ('partages', 'Partages')}
    </div>
    ${r1.calcule
      ? `<p class="statut-pdf ok">${icone('check', 16)}<span><strong>${r1.valeur} R1</strong> reliés à ce contenu dans le journal d'appels (calcul automatique).</span></p>`
      : champ('r1_manuel', "R1 générés (à la main, tant qu'aucun appel n'est relié)")}
    <button class="bouton-principal" type="submit">${c ? 'ENREGISTRER' : 'AJOUTER LE CONTENU'}</button>
    ${c ? `<button class="lien" type="button" id="supprimer">Supprimer ce contenu</button>` : ''}
  </form>`);
  f.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (!lienOk(v.lien.trim())) { toast('Le lien doit commencer par https://', true); return; }
    const data = { date: v.date, lien: texte(v.lien), type: v.type || null, format: v.format || null, sujet: texte(v.sujet), mot_cle: texte(v.mot_cle) };
    for (const k of ['vues', 'abonnes', 'commentaires', 'dm', 'enregistrements', 'partages']) data[k] = num(v[k]);
    if ('r1_manuel' in v) data.r1_manuel = num(v.r1_manuel);
    await pendant(e.submitter, 'Enregistrement…', () => pilotage.saveContenu(c?.id, data));
    fermerFenetre();
    toast(c ? 'Contenu modifié.' : 'Contenu ajouté.');
    apres();
  });
  f.querySelector('#supprimer')?.addEventListener('click', async (e) => {
    if (!confirm('Supprimer ce contenu ? Les appels reliés seront gardés, sans lien vers ce contenu.')) return;
    await pendant(e.target, 'Suppression…', () => pilotage.deleteContenu(c.id));
    fermerFenetre();
    toast('Contenu supprimé.');
    apres();
  });
}

// ───────────── Import CSV ─────────────
function telecharger(nom, contenu) {
  const url = URL.createObjectURL(new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nom });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function fenetreImport(genre, d, apres) {
  const appels = genre === 'appels';
  const f = fenetre(appels ? 'Importer mes appels' : 'Importer mes contenus', `
    <p>Dans ton tableur (Google Sheets, Excel, Numbers) : <strong>Fichier › Télécharger › CSV</strong>. La première ligne doit contenir les noms des colonnes.</p>
    <p class="petit">${appels
      ? 'Colonnes reconnues : date, prénom, type (R1/R2), source, contenu (lien), présente, résultat, montant, problématique, objection, enregistrement, transcript, appris.'
      : 'Colonnes reconnues : date, lien, type, format, sujet ou hook, mot-clé, vues, abonnés, commentaires, DM, R1, enregistrements, partages.'}
      Les noms approchants sont acceptés (accents, majuscules).</p>
    <button class="lien" type="button" id="modele">Télécharger un modèle vide</button>
    <label class="choix-video">${icone('doc', 18)}<span>Choisir le fichier CSV</span><input type="file" accept=".csv,text/csv,text/plain"></label>
    <div id="apercu-import"></div>`);
  f.querySelector('#modele').addEventListener('click', () => telecharger(appels ? 'modele-appels.csv' : 'modele-contenus.csv', appels ? MODELE_CSV_APPELS : MODELE_CSV_CONTENUS));
  f.querySelector('input[type=file]').addEventListener('change', async (e) => {
    const fichier = e.target.files[0];
    if (!fichier) return;
    const contenu = await fichier.text();
    const r = appels ? preparerImportAppels(contenu, d.contenus, d.appels) : preparerImportContenus(contenu, d.contenus);
    const zone = f.querySelector('#apercu-import');
    zone.innerHTML = `<div class="statut-pdf ${r.lignes.length ? 'ok' : 'attention'}"><span>
      <strong>${r.lignes.length} ligne${r.lignes.length > 1 ? 's' : ''} prête${r.lignes.length > 1 ? 's' : ''} à importer.</strong>
      ${r.doublons ? `<br>${r.doublons} déjà présente${r.doublons > 1 ? 's' : ''} dans ton pilotage (ignorée${r.doublons > 1 ? 's' : ''}).` : ''}
      ${r.colonnes.length ? `<br>Colonnes lues : ${r.colonnes.join(', ')}.` : ''}</span></div>
      ${r.erreurs.length ? `<ul class="erreurs-import">${r.erreurs.slice(0, 8).map((x) => `<li>${esc(x)}</li>`).join('')}${r.erreurs.length > 8 ? `<li>… et ${r.erreurs.length - 8} autres</li>` : ''}</ul>` : ''}
      ${r.lignes.length ? `<button class="bouton-principal" id="valider-import">IMPORTER ${r.lignes.length} LIGNE${r.lignes.length > 1 ? 'S' : ''}</button>` : ''}`;
    zone.querySelector('#valider-import')?.addEventListener('click', async (ev) => {
      await pendant(ev.target, 'Import…', () => (appels ? pilotage.importerAppels(r.lignes) : pilotage.importerContenus(r.lignes)));
      fermerFenetre();
      toast(`${r.lignes.length} ligne${r.lignes.length > 1 ? 's' : ''} importée${r.lignes.length > 1 ? 's' : ''}.`);
      apres();
    });
  });
}

// ═════════════ 4. Tableau de bord ═════════════
let vueTableau = 'semaine';
let decalage = 0; // 0 = période en cours, 1 = la précédente…

function barresTunnel(t, avant, cibles, objectifVentes) {
  const max = Math.max(1, ...t.etapes.map((e) => e.valeur));
  const ecarts = comparer(t, avant);
  return `<div class="tunnel">${t.etapes.map((e, i) => {
    const ec = ecarts[i];
    const cible = cibles?.[e.cle] > 0 ? Number(cibles[e.cle]) : null;
    return `<div class="tunnel-etape">
      ${i ? `<div class="tunnel-taux"><span>${e.nom_taux} <strong>${pct(e.taux)}</strong></span>
        <span class="petit">${[ec.taux != null ? `${signe(ec.taux * 100, ' pts')} vs avant` : '', cible ? `cible ${pct(cible)}` : ''].filter(Boolean).join(' · ')}</span></div>` : ''}
      <div class="tunnel-ligne">
        <span class="tunnel-libelle">${e.libelle}</span>
        <span class="tunnel-barre"><span style="width:${Math.max(2, (e.valeur / max) * 100)}%"></span></span>
        <span class="tunnel-valeur">${nombre(e.valeur, 0)}<small>${ec.valeur ? ` ${signe(ec.valeur)}` : ''}</small></span>
      </div>
    </div>`;
  }).join('')}
    <div class="tunnel-ca"><span>CA signé</span><strong>${euros(t.ca)}</strong>
      <span class="petit">${avant.ca || t.ca ? `${signe(t.ca - avant.ca, ' €')} vs avant · ` : ''}objectif ${nombre(objectifVentes, 1)} vente${objectifVentes > 1 ? 's' : ''} sur la période</span></div>
  </div>`;
}

// Petit histogramme SVG (une seule série, sans librairie)
function histogramme(points, { libelle, unite = '' }) {
  const valeurs = points.map((p) => p.valeur);
  if (!valeurs.some((v) => v > 0)) return `<p class="vide">Pas encore de données sur ces semaines.</p>`;
  const L = 320, H = 120, bas = 100, haut = 14;
  const max = Math.max(...valeurs);
  const pas = L / points.length;
  const largeur = Math.max(4, pas - 4);
  const barres = points.map((p, i) => {
    const h = p.valeur ? Math.max(3, ((bas - haut) * p.valeur) / max) : 0;
    const x = i * pas + (pas - largeur) / 2;
    return `<g><rect x="${x.toFixed(1)}" y="${(bas - h).toFixed(1)}" width="${largeur.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="#B266FF"${i === points.length - 1 ? '' : ' fill-opacity="0.75"'}>
      <title>${esc(p.libelle)} : ${nombre(p.valeur, 0)}${unite}</title></rect>
      ${p.valeur === max || i === points.length - 1 ? `<text x="${(x + largeur / 2).toFixed(1)}" y="${(bas - h - 4).toFixed(1)}" text-anchor="middle" class="histo-valeur">${nombre(p.valeur, 0)}</text>` : ''}
      ${i % 3 === (points.length - 1) % 3 ? `<text x="${(x + largeur / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" class="histo-axe">${esc(p.court)}</text>` : ''}</g>`;
  }).join('');
  return `<svg class="histo" viewBox="0 0 ${L} ${H}" role="img" aria-label="${esc(libelle)} : ${points.map((p) => `${p.libelle} ${p.valeur}`).join(', ')}">
    <line x1="0" x2="${L}" y1="${bas + 0.5}" y2="${bas + 0.5}" stroke="#3D1D6B"/>${barres}</svg>`;
}

async function ecranTableau(racine, profil, d) {
  const auj = aujourdhui();
  let p = vueTableau === 'mois' ? periodeMois(auj) : periodeSemaine(auj);
  for (let i = 0; i < decalage; i++) p = periodePrecedente(p);
  const t = tunnel(d.jours, d.appels, p);
  const avant = tunnel(d.jours, d.appels, periodePrecedente(p));
  const ventesMois = ventesObjectifMois(d.reglages);
  const objectifVentes = vueTableau === 'mois' ? ventesMois : ventesMois / SEMAINES_PAR_MOIS;
  const g = goulot(t, d.reglages.cibles);
  const ref = tunnel(d.jours, d.appels, periodeReference(auj, d.reglages.semaines_reference));
  const envers = calculEnvers(d.reglages, ref);
  const ca = caDuMois(d.appels, d.reglages, auj);
  const retard = decisionsEnRetard(d.decisions, auj);
  const meilleures = meilleuresSemaines(d.jours, d.appels, d.contenus);
  const sources = performanceSources(d.appels);
  const contenus = performanceContenus(d.contenus, d.appels).filter((c) => c.r1 || c.ventes).slice(0, 5);
  const parType = performanceParGroupe(d.contenus, d.appels, 'type').filter((x) => x.contenus);
  const objections = classementObjections(d.appels);
  const rien = !d.jours.length && !d.appels.length && !d.contenus.length;
  const semaines = Array.from({ length: 12 }, (_, i) => periodeSemaine(plusJours(auj, -7 * (11 - i))));
  const histo = (cle) => semaines.map((s) => ({ libelle: `Semaine du ${dateCourte(s.debut)}`, court: dateCourte(s.debut).replace(/\.$/, ''), valeur: tunnel(d.jours, d.appels, s)[cle] }));

  const blocEnvers = envers.possible ? `
      <div class="grille-envers">
        <div><strong>${envers.ventes}</strong><span class="petit">ventes / mois</span></div>
        <div><strong>${envers.r2}</strong><span class="petit">R2</span></div>
        <div><strong>${envers.r1_honores}</strong><span class="petit">R1 honorés</span></div>
        <div><strong>${envers.r1}</strong><span class="petit">R1 réservés</span></div>
        <div><strong>${nombre(envers.conversations, 0)}</strong><span class="petit">conversations DM</span></div>
        <div><strong>${nombre(envers.conversations_jour, 1)}</strong><span class="petit">conversations / jour</span></div>
      </div>
      <p class="texte">Il te faut <strong>${envers.setters} setter${envers.setters > 1 ? 's' : ''}</strong> à ${envers.capacite} conversations par jour pour tenir ce volume.</p>
      <p class="petit">Avec tes taux réels des ${d.reglages.semaines_reference} dernières semaines : prise de R1 ${pct(envers.taux.r1, 1)}, présence ${pct(envers.taux.r1_honores)}, passage en R2 ${pct(envers.taux.r2)}, closing ${pct(envers.taux.ventes)}. Arrondi à la personne supérieure à chaque étape.</p>`
    : `<p class="texte">Objectif : <strong>${envers.ventes ?? '—'} ventes par mois</strong>. Pour calculer le reste avec tes vrais taux, il manque :</p>
       <ul class="liste-manque">${envers.manque.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>`;

  rendre(racine, profil, 'tableau', `
    ${bannierePointSemaine(true)}
    ${retard.length ? `<section class="carte carte-alerte">
      <div class="surtitre-carte" style="color:${ORANGE}">${retard.length} DÉCISION${retard.length > 1 ? 'S' : ''} EN RETARD</div>
      ${retard.map((x) => `<a class="ligne-decision-retard" href="#/decisions"><strong>${esc(x.decision)}</strong><span class="petit">échéance ${dateAvecJour(x.echeance)}</span></a>`).join('')}
    </section>` : ''}
    ${rien ? `<section class="carte"><div class="titre-carte">Ton pilotage est vide pour l'instant</div>
      <p class="texte">Rien n'est inventé ici : tous les chiffres viennent de ce que tu saisis. Pour démarrer :</p>
      <ol class="etapes"><li><a href="#/jour">Saisis ta journée</a> (30 secondes, chaque soir).</li>
      <li><a href="#/appels">Ajoute tes R1 et R2</a>, ou importe ton tableau actuel (CSV).</li>
      <li><a href="#/contenus">Ajoute tes contenus</a> pour savoir lesquels amènent des ventes.</li></ol></section>` : ''}

    <section class="carte">
      <div class="ligne-entre entete-periode">
        <div class="filtres" role="tablist">
          <button class="filtre${vueTableau === 'semaine' ? ' actif' : ''}" data-vue="semaine">Semaine</button>
          <button class="filtre${vueTableau === 'mois' ? ' actif' : ''}" data-vue="mois">Mois</button>
        </div>
        <div class="navigation-periode">
          <button class="bouton-icone" data-decaler="1" aria-label="Période précédente">${icone('retour', 18)}</button>
          <span>${titrePeriode(p)}</span>
          <button class="bouton-icone" data-decaler="-1" aria-label="Période suivante"${decalage ? '' : ' disabled'}>${icone('chevron', 18)}</button>
        </div>
      </div>
      <div class="surtitre-carte">MON TUNNEL</div>
      ${t.vide ? `<p class="vide">Aucune saisie ni aucun appel sur cette période.</p>` : barresTunnel(t, avant, d.reglages.cibles, objectifVentes)}
      ${!t.vide ? `<p class="petit">Une vente signée dès le R1 compte aussi dans les R2. « vs avant » : comparé ${vueTableau === 'mois' ? 'au mois' : 'à la semaine'} précédent${vueTableau === 'mois' ? '' : 'e'}.</p>` : ''}
    </section>

    <section class="carte ${g ? 'carte-goulot' : ''}">
      <div class="surtitre-carte">GOULOT D'ÉTRANGLEMENT · ${titrePeriode(p).toUpperCase()}</div>
      ${g ? `<div class="titre-carte">${esc(g.etape)} : ${pct(g.taux)}</div>
        <p class="texte">Entre <strong>${g.avant}</strong> et <strong>${g.apres}</strong>, tu perds <strong>${g.perdus} personne${g.perdus > 1 ? 's' : ''} sur ${g.depart}</strong>${g.cible ? ` (ta cible : ${pct(g.cible)})` : ''}. C'est l'étape à travailler en priorité.</p>`
        : `<p class="vide">Pas assez de données sur la période pour repérer l'étape qui bloque.</p>`}
    </section>

    <div class="grille-pilotage">
      <section class="carte">
        <div class="surtitre-carte">CA DU MOIS · ${titrePeriode(ca.periode).toUpperCase()}</div>
        <div class="gros-chiffre">${euros(ca.ca)} <small>/ ${euros(ca.objectif)}</small></div>
        <div class="jauge" role="img" aria-label="${pct(ca.progression)} de l'objectif"><div style="width:${(ca.progression || 0) * 100}%"></div></div>
        <p class="texte">${ca.reste ? `Il reste <strong>${euros(ca.reste)}</strong> à signer, soit <strong>${ca.ventes_restantes} vente${ca.ventes_restantes > 1 ? 's' : ''}</strong> en ${ca.jours_restants} jour${ca.jours_restants > 1 ? 's' : ''}.` : '<strong>Objectif du mois atteint !</strong>'}</p>
        <p class="petit">${ca.ventes} vente${ca.ventes > 1 ? 's' : ''} signée${ca.ventes > 1 ? 's' : ''} ce mois-ci sur ${ca.ventes_objectif}.</p>
      </section>
      <section class="carte">
        <div class="surtitre-carte">LE CALCUL À L'ENVERS</div>
        ${blocEnvers}
        <a class="lien-chat" href="#/reglages">Modifier l'objectif, le prix ou la capacité d'une setter ›</a>
      </section>
    </div>

    <div class="grille-pilotage">
      <section class="carte"><div class="surtitre-carte">CONVERSATIONS DM PAR SEMAINE</div>${histogramme(histo('conversations'), { libelle: 'Conversations DM par semaine' })}</section>
      <section class="carte"><div class="surtitre-carte">VENTES PAR SEMAINE</div>${histogramme(histo('ventes'), { libelle: 'Ventes par semaine' })}</section>
    </div>

    <section class="carte">
      <div class="surtitre-carte">MES 3 MEILLEURES SEMAINES</div>
      ${meilleures.assez ? `<div class="meilleures">${meilleures.semaines.map((s, i) => `<div class="meilleure">
        <div class="ligne-entre"><strong>${i + 1}. Semaine du ${dateCourte(s.periode.debut)}</strong><span class="statut" style="color:${VERT}">${s.ventes} vente${s.ventes > 1 ? 's' : ''} · ${euros(s.ca)}</span></div>
        <p class="petit">${s.conversations} DM · ${s.r1} R1 · ${s.r1_honores} honorés · ${s.r2} R2 · ${s.contenus_postes} contenus · closing ${pct(s.etapes[4].taux)}</p>
        ${s.points.length ? `<ul class="points">${s.points.map((x) => `<li>${x.genre === 'source'
          ? `Source principale des R1 : <strong>${esc(libelleSource(x.valeur))}</strong> (${x.r1})`
          : x.genre === 'taux'
            ? `${esc(x.libelle)} : <strong>${pct(x.valeur)}</strong> contre ${pct(x.moyenne)} les autres semaines`
            : `${esc(x.libelle)} : <strong>${nombre(x.valeur, 0)}</strong> contre ${nombre(x.moyenne, 1)} en moyenne (${signe(x.ecart * 100, ' %')})`}</li>`).join('')}</ul>` : ''}
        ${s.fiches_contenus.length ? `<p class="petit">Contenus : ${s.fiches_contenus.map((c) => esc(c.sujet || c.lien || 'sans titre')).join(' · ')}</p>` : ''}
      </div>`).join('')}</div><p class="petit">Comparées à la moyenne des autres semaines (${meilleures.total - meilleures.semaines.length} semaine${meilleures.total - meilleures.semaines.length > 1 ? 's' : ''}).</p>`
        : `<p class="vide">Il faut au moins 2 semaines de données pour les comparer (${meilleures.total} pour l'instant).</p>`}
    </section>

    <div class="grille-pilotage">
      <section class="carte">
        <div class="surtitre-carte">PERFORMANCE PAR SOURCE · DEPUIS LE DÉBUT</div>
        ${sources.length ? `<div class="tableau-mini"><div class="tableau-mini-tete"><span>Source</span><span>R1</span><span>Honorés</span><span>Ventes</span><span>CA</span></div>
          ${sources.map((s) => `<div class="tableau-mini-ligne"><span>${esc(libelleSource(s.source))}</span><span>${s.r1}</span><span>${s.r1_honores}</span><span>${s.ventes}</span><span>${euros(s.ca)}</span></div>`).join('')}</div>`
          : `<p class="vide">Aucun appel enregistré.</p>`}
      </section>
      <section class="carte">
        <div class="surtitre-carte">CONTENUS QUI AMÈNENT DES R1 ET DES VENTES</div>
        ${contenus.length ? contenus.map((c) => `<div class="ligne-perf"><span><strong>${esc(c.sujet || c.lien || 'Sans titre')}</strong><br><span class="petit">${dateCourte(c.date)}${c.type ? ` · ${TYPES_CONTENU[c.type]}` : ''}${c.vues != null ? ` · ${nombre(c.vues, 0)} vues` : ''}</span></span>
          <span class="petit droite">${c.r1 ?? 0} R1${c.r1_calcule ? ' ✓' : ''}<br>${c.ventes} vente${c.ventes > 1 ? 's' : ''}</span></div>`).join('')
          : `<p class="vide">${d.contenus.length ? "Aucun contenu n'a encore de R1 : relie tes appels à leur contenu d'origine." : 'Aucun contenu enregistré.'}</p>`}
        ${parType.length > 1 ? `<div class="surtitre-carte">PAR TYPE</div>${parType.map((x) => `<div class="ligne-perf"><span>${esc(TYPES_CONTENU[x.groupe] || 'Type non renseigné')} <span class="petit">(${x.contenus})</span></span><span class="petit droite">${nombre(x.dm, 0)} DM · ${nombre(x.r1, 0)} R1 · ${x.ventes} ventes</span></div>`).join('')}` : ''}
      </section>
    </div>

    <div class="grille-pilotage">
      <section class="carte">
        <div class="surtitre-carte">OBJECTIONS LES PLUS FRÉQUENTES</div>
        ${objections.frequentes.length ? `<ol class="liste-objections">${objections.frequentes.slice(0, 6).map((o) => `<li><span>${esc(o.objection)}</span><span class="petit">${o.total} fois</span></li>`).join('')}</ol>` : `<p class="vide">Aucune objection notée dans tes appels.</p>`}
      </section>
      <section class="carte">
        <div class="surtitre-carte">CELLES QUI REVIENNENT CHEZ LES NON-SIGNÉES</div>
        ${objections.non_signees.length ? `<ol class="liste-objections">${objections.non_signees.slice(0, 6).map((o) => `<li><span>${esc(o.objection)}</span><span class="petit">${o.non_signees} non signée${o.non_signees > 1 ? 's' : ''}</span></li>`).join('')}</ol>` : `<p class="vide">Rien à signaler pour l'instant.</p>`}
      </section>
    </div>

    <section class="carte">
      <div class="surtitre-carte">ANALYSE PAR CLAUDE</div>
      <p class="petit">Claude lit tes saisies, tes appels (et les transcripts collés), tes contenus et tes décisions en cours, puis te propose une décision prioritaire.</p>
      <div class="actions-programme">
        <button class="bouton-principal compact" data-analyser="semaine">${icone('progres', 16)}ANALYSE MA SEMAINE</button>
        <button class="bouton-contour compact" data-analyser="mois">Analyse mon mois</button>
      </div>
    </section>`);

  racine.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => { vueTableau = b.dataset.vue; decalage = 0; ecranTableau(racine, profil, d).then(() => brancherAnalyse(racine, d)); }));
  racine.querySelectorAll('[data-decaler]').forEach((b) => b.addEventListener('click', () => { decalage = Math.max(0, decalage + Number(b.dataset.decaler)); ecranTableau(racine, profil, d).then(() => brancherAnalyse(racine, d)); }));
}
const brancherAnalyse = (racine, d) => racine.querySelectorAll('[data-analyser]').forEach((b) => b.addEventListener('click', () => lancerAnalyse(b.dataset.analyser, b, d)));

// ═════════════ 5. Analyse par Claude ═════════════
async function lancerAnalyse(type, bouton, d) {
  const donnees = construireDonneesAnalyse({ type, aujourdhui: aujourdhui(), ...d });
  const t = donnees.donnees.tunnel_periode;
  const vide = !t.jours_saisis && !t.r1_reserves && !donnees.donnees.appels_periode.length && !donnees.donnees.contenus_periode.length;
  if (vide && !confirm(`Rien n'est saisi sur ${type === 'mois' ? 'ce mois-ci' : 'cette semaine'}. Claude te dira surtout quoi remplir. Lancer quand même ?`)) return;
  try {
    const analyse = await pendant(bouton, 'Claude analyse… (jusqu\'à 1 min)', () => pilotage.analyser({
      type, debut: donnees.periode.debut, fin: donnees.periode.fin, donnees: donnees.donnees, transcripts_raccourcis: donnees.transcripts_raccourcis
    }));
    toast('Analyse terminée et enregistrée.');
    location.hash = `#/analyses/${analyse.id}`;
  } catch (e) { /* message déjà affiché */ }
}

function liste(items) {
  return items?.length ? `<ul class="points">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="petit">—</p>';
}
function carteAnalyse(a, decisions, ouverte) {
  const r = a.resultat || {};
  const dejaAjoutee = decisions.some((x) => x.analyse_id === a.id);
  const dec = r.decision || {};
  return `<details class="carte analyse"${ouverte ? ' open' : ''} id="analyse-${esc(a.id)}">
    <summary><span><strong>${a.periode === 'mois' ? 'Mois' : 'Semaine'} ${a.periode === 'mois' ? titrePeriode(periodeMois(a.debut)) : `du ${dateCourte(a.debut)} au ${dateCourte(a.fin)}`}</strong><br>
      <span class="petit">Analysée le ${dateAvecJour(String(a.created_at).slice(0, 10))}${r.donnees_suffisantes === false ? ' · données insuffisantes' : ''}</span></span>${icone('chevron', 18)}</summary>
    ${r.donnees_suffisantes === false ? `<div class="statut-pdf attention"><span><strong>Données insuffisantes.</strong> À remplir :${liste(r.a_remplir)}</span></div>` : ''}
    <div class="analyse-partie"><h3>1. Mes chiffres</h3><p class="texte">${esc(r.chiffres || '—')}</p></div>
    <div class="analyse-partie"><h3>2. Le goulot d'étranglement</h3><p class="texte">${esc(r.goulot || '—')}</p></div>
    <div class="analyse-partie"><h3>3. Ce qui a marché, à reproduire</h3>${liste(r.reproduire)}</div>
    <div class="analyse-partie"><h3>4. Ce qui ne marche plus, à ajuster</h3>${liste(r.ajuster)}</div>
    <div class="analyse-partie"><h3>5. Les objections à travailler</h3>${liste(r.objections)}</div>
    ${r.donnees_suffisantes !== false && r.a_remplir?.length ? `<div class="analyse-partie"><h3>Pour une analyse plus précise, remplis aussi</h3>${liste(r.a_remplir)}</div>` : ''}
    ${dec.decision ? `<div class="decision-proposee">
      <div class="surtitre-carte">6. TA DÉCISION PRIORITAIRE</div>
      <div class="titre-carte">${esc(dec.decision)}</div>
      ${dec.pourquoi ? `<p class="texte">${esc(dec.pourquoi)}</p>` : ''}
      ${dec.echeance ? `<p class="petit">Échéance : ${dateAvecJour(dec.echeance)}</p>` : ''}
      ${dejaAjoutee ? `<span class="statut" style="color:${VERT}">${icone('check', 16)} Ajoutée à tes décisions</span>`
        : `<button class="bouton-principal compact" data-ajouter-decision="${esc(a.id)}">${icone('plus', 16)}AJOUTER À MES DÉCISIONS</button>`}
    </div>` : ''}
    <p class="petit">${a.transcripts_raccourcis ? `${a.transcripts_raccourcis} transcript(s) trop long(s) ont été raccourcis pour l'analyse. ` : ''}Analyse faite par Claude à partir de tes seules données : vérifie toujours les chiffres.</p>
  </details>`;
}

async function ecranAnalyses(racine, profil, d, [ouverte]) {
  rendre(racine, profil, 'analyses', `
    <section class="carte">
      <div class="surtitre-carte">LANCER UNE ANALYSE</div>
      <p class="petit">Les données de la période (saisies du jour, appels et transcripts collés, contenus, décisions en cours) sont envoyées à Claude. ${MODE === 'demo' ? '<strong>En démo, ce bouton ne fonctionne pas</strong> (il faut Supabase et la fonction analyse-pilotage).' : ''}</p>
      <div class="actions-programme">
        <button class="bouton-principal compact" data-analyser="semaine">${icone('progres', 16)}ANALYSE MA SEMAINE</button>
        <button class="bouton-contour compact" data-analyser="mois">Analyse mon mois</button>
      </div>
    </section>
    <div class="sous-titre-page">Historique</div>
    ${d.analyses.map((a, i) => carteAnalyse(a, d.decisions, ouverte ? a.id === ouverte : i === 0)).join('') || '<section class="carte"><p class="vide">Aucune analyse pour le moment.</p></section>'}`);
  racine.querySelectorAll('[data-ajouter-decision]').forEach((b) => b.addEventListener('click', async () => {
    const a = d.analyses.find((x) => x.id === b.dataset.ajouterDecision);
    const dec = a.resultat.decision;
    await pendant(b, 'Ajout…', () => pilotage.saveDecision(null, {
      decision: dec.decision, pourquoi: dec.pourquoi || null, echeance: /^\d{4}-\d{2}-\d{2}$/.test(dec.echeance || '') ? dec.echeance : null,
      statut: 'a_faire', analyse_id: a.id
    }));
    toast('Décision ajoutée.');
    ecranPilotage(racine, profil, ['analyses', a.id]);
  }));
  if (ouverte) racine.querySelector(`#analyse-${CSS.escape(ouverte)}`)?.scrollIntoView({ block: 'start' });
}

// ═════════════ 6. Décisions ═════════════
async function ecranDecisions(racine, profil, d) {
  const auj = aujourdhui();
  const ouvertes = d.decisions.filter(decisionOuverte)
    .sort((a, b) => (a.echeance || '9999').localeCompare(b.echeance || '9999'));
  const fermees = d.decisions.filter((x) => !decisionOuverte(x));
  const ligne = (x) => {
    const enRetard = decisionOuverte(x) && x.echeance && x.echeance < auj;
    return `<div class="decision${enRetard ? ' en-retard' : ''}">
      <div class="ligne-entre"><strong>${esc(x.decision)}</strong>
        <select data-statut="${esc(x.id)}" aria-label="Statut de la décision">${options(STATUTS_DECISION, x.statut)}</select></div>
      ${x.pourquoi ? `<p class="petit">Pourquoi : ${esc(x.pourquoi)}</p>` : ''}
      <p class="petit">${x.echeance ? `${enRetard ? `<span style="color:${ORANGE}">En retard · </span>` : ''}Échéance : ${dateAvecJour(x.echeance)}` : 'Sans échéance'}${x.analyse_id ? ' · proposée par une analyse' : ''}</p>
      ${x.resultat ? `<p class="texte">Ce que ça a donné : ${esc(x.resultat)}</p>` : ''}
      <button class="lien" data-modifier="${esc(x.id)}">Modifier</button>
    </div>`;
  };
  rendre(racine, profil, 'decisions', `
    <section class="carte liste-decisions"><div class="surtitre-carte">EN COURS · ${ouvertes.length}</div>
      ${ouvertes.map(ligne).join('') || '<p class="vide">Aucune décision en cours.</p>'}</section>
    ${fermees.length ? `<section class="carte liste-decisions"><div class="surtitre-carte">TERMINÉES OU ABANDONNÉES · ${fermees.length}</div>${fermees.map(ligne).join('')}</section>` : ''}`,
  `<button class="bouton-principal compact" id="nouvelle">${icone('plus', 18)}NOUVELLE DÉCISION</button>`);
  const apres = () => recharger(racine, profil, 'decisions');
  racine.querySelector('#nouvelle').addEventListener('click', () => formulaireDecision(null, apres));
  racine.querySelectorAll('[data-modifier]').forEach((b) => b.addEventListener('click', () => formulaireDecision(d.decisions.find((x) => x.id === b.dataset.modifier), apres)));
  racine.querySelectorAll('[data-statut]').forEach((s) => s.addEventListener('change', async () => {
    try {
      await pilotage.saveDecision(s.dataset.statut, { statut: s.value });
      toast(`Décision : ${STATUTS_DECISION[s.value].toLowerCase()}.`);
      const x = d.decisions.find((y) => y.id === s.dataset.statut);
      if ((s.value === 'faite' || s.value === 'abandonnee') && !x.resultat) formulaireDecision({ ...x, statut: s.value }, apres, true);
      else apres();
    } catch (e) { toast(e.message, true); }
  }));
}

function formulaireDecision(x, apres, bilan = false) {
  const f = fenetre(bilan ? 'Ce que ça a donné' : x ? 'Modifier la décision' : 'Nouvelle décision', `<form class="formulaire">
    <label>Décision<input name="decision" value="${esc(x?.decision || '')}" required></label>
    <label>Pourquoi<textarea name="pourquoi" rows="2">${esc(x?.pourquoi || '')}</textarea></label>
    <div class="grille-2">
      <label>Échéance<input type="date" name="echeance" value="${esc(x?.echeance || '')}"></label>
      <label>Statut<select name="statut">${options(STATUTS_DECISION, x?.statut || 'a_faire')}</select></label>
    </div>
    <label>Ce que ça a donné<textarea name="resultat" rows="3" placeholder="Résultat observé, chiffres avant / après…">${esc(x?.resultat || '')}</textarea></label>
    <button class="bouton-principal" type="submit">ENREGISTRER</button>
    ${x ? '<button class="lien" type="button" id="supprimer">Supprimer cette décision</button>' : ''}
  </form>`);
  if (bilan) f.querySelector('[name=resultat]').focus();
  f.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    await pendant(e.submitter, 'Enregistrement…', () => pilotage.saveDecision(x?.id, {
      decision: v.decision.trim(), pourquoi: texte(v.pourquoi), echeance: v.echeance || null, statut: v.statut, resultat: texte(v.resultat)
    }));
    fermerFenetre();
    toast('Décision enregistrée.');
    apres();
  });
  f.querySelector('#supprimer')?.addEventListener('click', async (e) => {
    if (!confirm('Supprimer cette décision ?')) return;
    await pendant(e.target, 'Suppression…', () => pilotage.deleteDecision(x.id));
    fermerFenetre();
    apres();
  });
  f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('[data-fermer]')) apres(); });
}

// ═════════════ 7. Réglages ═════════════
async function ecranReglages(racine, profil, d) {
  const r = d.reglages;
  const cible = (cle, libelle) => `<label>${libelle}<span class="avec-unite"><input type="number" name="cible_${cle}" min="0" max="100" step="0.1" inputmode="decimal" value="${r.cibles?.[cle] ? nombre(r.cibles[cle] * 100, 1).replace(',', '.') : ''}" placeholder="—"><em>%</em></span></label>`;
  rendre(racine, profil, 'reglages', `
    <section class="carte large">
      <form class="formulaire" id="form-reglages">
        <div class="surtitre-carte">OBJECTIF</div>
        <div class="grille-2">
          <label>Objectif de CA par mois<span class="avec-unite"><input type="number" name="objectif_ca" min="0" step="100" value="${esc(r.objectif_ca)}" required><em>€</em></span></label>
          <label>Prix de l'offre<span class="avec-unite"><input type="number" name="prix_offre" min="1" step="1" value="${esc(r.prix_offre)}" required><em>€</em></span></label>
          <label>Capacité d'une setter<span class="avec-unite"><input type="number" name="capacite_setter" min="1" step="1" value="${esc(r.capacite_setter)}" required><em>/ jour</em></span></label>
          <label>Taux réels calculés sur<span class="avec-unite"><input type="number" name="semaines_reference" min="1" max="52" step="1" value="${esc(r.semaines_reference)}" required><em>sem.</em></span></label>
        </div>
        <p class="petit">Soit ${ventesObjectifMois(r) ?? '—'} ventes par mois (arrondi à la vente supérieure).</p>
        <div class="surtitre-carte">TAUX CIBLES (FACULTATIF)</div>
        <p class="petit">Si tu les remplis, le tableau de bord compare tes taux à ces cibles et le goulot devient l'étape la plus loin de sa cible. Laisse vide si tu n'en as pas.</p>
        <div class="grille-2">${cible('r1', 'Prise de R1 (R1 / conversations)')}${cible('r1_honores', 'Présence (honorés / réservés)')}${cible('r2', 'Passage en R2')}${cible('ventes', 'Closing (ventes / R2)')}</div>
        <button class="bouton-principal" type="submit">ENREGISTRER</button>
      </form>
    </section>`);
  racine.querySelector('#form-reglages').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const cibles = {};
    for (const e2 of ETAPES.slice(1)) if (num(v[`cible_${e2.cle}`]) > 0) cibles[e2.cle] = num(v[`cible_${e2.cle}`]) / 100;
    await pendant(e.submitter, 'Enregistrement…', () => pilotage.saveReglages({
      objectif_ca: num(v.objectif_ca), prix_offre: num(v.prix_offre), capacite_setter: Math.round(num(v.capacite_setter)),
      semaines_reference: Math.round(num(v.semaines_reference)), cibles
    }));
    toast('Réglages enregistrés.');
    recharger(racine, profil, 'reglages');
  });
}
