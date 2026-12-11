// ESPACE COACH — tableau de bord, fiches élèves, corrections vidéo, bilans, compétitrices.
import { api, MODE } from './data.js';
import {
  esc, icone, VERSION_APP, dateCourte, dateAvecJour, joursAvant, bilanEnRetard, departBilans, prochainWeekendBilan, texteWeekendBilan, nombre, ecart, badge,
  toast, fenetre, fermerFenetre, pendant, courbe, compresserImage, semaineCoaching, finCoaching
} from './ui.js';
import { retourBilanHtml, brancherRetours, vocalRetour } from './bilans.js';
import { enregistreurVocal } from './vocal.js';
import { lireMacrosPdf, kcalDepuisMacros } from './macros.js';
import { afficherPhotos, blocCharges } from './eleve.js';
import { conversation } from './chat.js';
import { videoPrete } from './compression.js';
import { etatHtml, formeGlobale, SEUIL_VIGILANCE } from './etat.js';
import { grillePhotos, chargerPhotos, preparerPhotos, suivreChoixPhotos } from './photos.js';
import { NOM_VIDEOTHEQUE } from './config.js';
import { carteProgramme, brancherFichiers } from './programmes.js';
import { CATEGORIES, vignette, chargerMiniatures, ouvrirVideo, lienValide, lecteurLien } from './videotheque.js';
import { carteRappels } from './rappels.js';
import { programmesApp, blocProgrammeAbonnee } from './admin-programmes.js';
import { reglagesNutrition } from './nutrition-app.js';
import { blocSuiviAbonnee, bilansApp } from './suivi-app.js';
import { detecterPlateau, exercicesPrincipaux } from './montee-calcul.js';
import { FORMULES, STATUTS, formuleDe, statutDe, estApp, compteValide, accesOuvert, intervalleBilan } from './formules.js';

const VERT = '#7FE0B8';
const ORANGE = '#FFB86B';
const GRIS = '#BCA8DE';

// Deux espaces bien séparés : le coaching (Personnalisé, Autonomie) et les abonnées Booty Flow App
const MENU = [
  { groupe: 'COACHING' },
  { route: 'coach', libelle: 'Mes élèves', icone: 'eleves' },
  { route: 'coach/nutrition', libelle: 'Plans nutrition', icone: 'nutrition' },
  { route: 'coach/videos', libelle: 'Vidéos à corriger', icone: 'video' },
  { route: 'coach/competitrices', libelle: 'Compétitrices', icone: 'etoile' },
  { route: 'coach/bilans', libelle: 'Bilans', icone: 'progres' },
  { route: 'coach/charges', libelle: 'Suivi des charges', icone: 'haltere' },
  { route: 'coach/messages', libelle: 'Messages', icone: 'chat' },
  { groupe: 'ABONNÉES BOOTY FLOW APP', app: true },
  { route: 'coach/abonnees', libelle: 'Abonnées', icone: 'compte', app: true },
  { route: 'coach/programmes', libelle: 'Programmes', icone: 'haltere', app: true },
  { route: 'coach/bilans-app', libelle: 'Bilans du mois', icone: 'check', app: true },
  { route: 'coach/nutrition-app', libelle: 'Nutrition App', icone: 'nutrition', app: true },
  { route: 'coach/webhooks', libelle: 'Journal Systeme.io', icone: 'doc', app: true },
  { groupe: 'POUR TOUTES' },
  { route: 'coach/videotheque', libelle: NOM_VIDEOTHEQUE, icone: 'lecture' }
];
// Élèves du coaching uniquement (les abonnées App ont leur propre espace)
const elevesCoaching = (liste) => liste.filter((e) => compteValide(e) && !estApp(e));

export function page(profil, actif, contenu) {
  const liens = MENU.map((m) => {
    if (m.groupe) return `<div class="menu-groupe${m.app ? ' menu-groupe-app' : ''}">${m.groupe}</div>`;
    const on = m.route === actif;
    return `<a href="#/${m.route}" class="menu-lien${m.app ? ' menu-app' : ''}${on ? ' actif' : ''}"${on ? ' aria-current="page"' : ''}>${icone(m.icone, 20)}<span>${m.libelle}</span></a>`;
  }).join('');
  return `<div class="bureau">
    <aside class="barre-laterale">
      <img src="img/banniere.jpg" alt="Booty Flow Coaching" class="logo-lateral">
      <nav aria-label="Menu coach">${liens}</nav>
      <button class="menu-lien deconnexion" id="deconnexion">${icone('sortie', 20)}<span>Se déconnecter</span></button>
    </aside>
    <main class="bureau-contenu">${contenu}<p class="version">Booty Flow · version ${VERSION_APP}</p></main>
  </div>`;
}

function titre(texte, action = '') {
  return `<div class="bureau-tete">
    <div><div class="surtitre">ESPACE COACH</div><h1>${texte}</h1></div>
    <div class="bureau-actions">${action}<img src="img/coach.jpg" alt="" class="avatar-coach"></div>
  </div>`;
}

function statutEleve(e, aCorriger, bilans) {
  const siennes = aCorriger.filter((v) => v.eleve_id === e.id);
  if (siennes.some((v) => v.type !== 'posing')) return ['Vidéo à corriger', ORANGE];
  if (siennes.length) return ['Posing à corriger', ORANGE];
  if (bilans.some((b) => b.eleve_id === e.id && !b.lu)) return ['Bilan reçu', VERT];
  const depart = departBilans(e, bilans.filter((b) => b.eleve_id === e.id));
  if (depart && bilanEnRetard(depart, bilans.filter((b) => b.eleve_id === e.id), intervalleBilan(e))) return ['Bilan en retard', ORANGE];
  const dernier = bilans.filter((b) => b.eleve_id === e.id).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const forme = formeGlobale(dernier);
  if (forme != null && forme <= SEUIL_VIGILANCE) return ['Forme basse', ORANGE];
  return ['À jour', GRIS];
}

function initiale(prenom) {
  return `<span class="initiale" aria-hidden="true">${esc((prenom || '?').charAt(0).toUpperCase())}</span>`;
}

// Coaching bientôt fini : alerte à partir de 14 jours avant la fin
const ALERTE_FIN_JOURS = 14;
function celluleSemaine(e) {
  const semaine = semaineCoaching(e);
  const pct = Math.min(100, Math.round((semaine / Math.max(1, e.semaines_total)) * 100));
  const f = finCoaching(e);
  const termine = f && f.jours <= 0;
  const bientot = f && !termine && f.jours <= ALERTE_FIN_JOURS;
  const couleur = termine || bientot ? ORANGE : null;
  return `<span class="cellule-semaine">${termine ? `<strong style="color:${ORANGE}">Coaching terminé</strong>` : `Sem. ${semaine} / ${e.semaines_total}`}
    <span class="jauge mini"><span style="width:${termine ? 100 : pct}%${couleur ? `;background:${couleur};box-shadow:none` : ''}"></span></span>
    ${bientot ? `<span class="petit" style="color:${ORANGE}">Fin dans ${f.jours} j</span>` : ''}</span>`;
}

// Carte d'alerte en haut du tableau de bord : coachings terminés et ceux qui finissent bientôt
function finsDeCoaching(eleves) {
  const fins = eleves.map((e) => ({ e, f: finCoaching(e) }))
    .filter(({ e, f }) => f && f.jours <= ALERTE_FIN_JOURS && statutDe(e) !== 'expire')
    .sort((a, b) => a.f.jours - b.f.jours);
  if (!fins.length) return '';
  const terminees = fins.filter(({ f }) => f.jours <= 0).length;
  return `<section class="carte attente fin-coaching">
    <div class="surtitre-carte" style="color:${ORANGE}">${icone('cloche', 14, ORANGE)} FIN DE COACHING${terminees ? ` · ${terminees} TERMINÉ${terminees > 1 ? 'S' : ''}` : ''}</div>
    <p class="petit">Propose-leur la suite (renouvellement, Autonomie ou Booty Flow App). Quand c'est réglé, change sa date d'entrée ou passe son statut en « Expiré » dans sa fiche : l'alerte disparaît.</p>
    ${fins.map(({ e, f }) => `<a href="#/coach/eleve/${esc(e.id)}" class="ligne-attente">
      <span class="cellule-nom">${initiale(e.prenom)}<span><strong>${esc(e.prenom)}</strong><br>
        <span class="petit">${f.jours <= 0 ? `Terminé le ${dateAvecJour(f.fin)}` : `Se termine le ${dateAvecJour(f.fin)} · dans ${f.jours} jour${f.jours > 1 ? 's' : ''}`}</span></span></span>
      ${f.jours <= 0 ? badge('TERMINÉ', ORANGE) : badge(`J-${f.jours}`, ORANGE)}
    </a>`).join('')}
  </section>`;
}

// ───────────── Tableau de bord : Mes élèves ─────────────
async function tableau(racine, profil) {
  const [inscrites, aCorriger, bilans] = await Promise.all([
    api.listEleves(), api.listVideos({ statut: 'a_corriger' }), api.listBilans()
  ]);
  // Mes élèves = coaching (Personnalisé et Autonomie) ; les abonnées App ont leur propre page
  const enAttente = inscrites.filter((e) => !compteValide(e));
  const eleves = elevesCoaching(inscrites);
  const nonLus = bilans.filter((b) => !b.lu).length;
  const posings = aCorriger.filter((v) => v.type === 'posing').length;
  const stat = (libelle, valeur, ic, lien) => `<a href="${lien}" class="carte stat">
    <div class="ligne-entre"><span class="petit">${libelle}</span>${icone(ic, 20, 'var(--accent)')}</div>
    <strong>${valeur}</strong></a>`;

  const lignes = eleves.map((e) => {
    const [statut, couleur] = statutEleve(e, aCorriger, bilans);
    return `<a href="#/coach/eleve/${esc(e.id)}" class="tableau-ligne">
      <span class="cellule-nom">${initiale(e.prenom)}<strong>${esc(e.prenom)}</strong>${formuleDe(e) === 'autonomie' ? badge('AUTONOMIE', VERT) : ''}${e.competitrice ? badge('COMPÉTITRICE') : ''}${statutDe(e) === 'expire' ? badge('EXPIRÉ', ORANGE) : ''}</span>
      <span class="gris">${esc(e.objectif || '—')}</span>
      ${celluleSemaine(e)}
      <span class="statut" style="color:${couleur}">${statut}</span>
      <span class="gris" aria-hidden="true">${icone('chevron', 20)}</span>
    </a>`;
  }).join('');

  racine.innerHTML = page(profil, 'coach', titre(`Bonjour ${esc(profil.prenom)}`,
    `<button class="bouton-principal compact" id="ajouter">${icone('plus', 18)}AJOUTER UNE ÉLÈVE</button>`) + `
    <div class="grille-stats">
      ${stat('Élèves actives', eleves.length, 'eleves', '#/coach')}
      ${stat('Vidéos à corriger', aCorriger.length - posings, 'video', '#/coach/videos')}
      ${stat('Bilans reçus', nonLus, 'check', '#/coach/bilans')}
      ${stat('Posing à corriger', posings, 'etoile', '#/coach/competitrices')}
    </div>
    ${enAttente.length ? `<section class="carte attente">
      <div class="surtitre-carte">À VALIDER · ${enAttente.length} NOUVEAU${enAttente.length > 1 ? 'X' : ''} COMPTE${enAttente.length > 1 ? 'S' : ''}</div>
      <p class="petit">Ces personnes ont créé leur compte avec « Créer mon compte ». Elles n'ont accès à rien tant que tu ne les as pas validées.</p>
      ${enAttente.map((e) => `<form class="ligne-attente" data-valider="${esc(e.id)}">
        <span class="cellule-nom">${initiale(e.prenom)}<span><strong>${esc(e.prenom)}</strong><br><span class="petit">${esc(e.email || '')} · inscrite le ${dateCourte(e.created_at)}</span></span></span>
        <select name="formule" aria-label="Formule de ${esc(e.prenom)}">${Object.entries(FORMULES).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
        <button class="bouton-principal compact" type="submit">VALIDER</button>
      </form>`).join('')}
    </section>` : ''}
    ${finsDeCoaching(eleves)}
    <div id="zone-rappels"></div>
    <section class="carte tableau">
      <div class="tableau-tete"><span>ÉLÈVE</span><span>OBJECTIF</span><span>SEMAINE</span><span>STATUT</span><span></span></div>
      ${lignes || '<p class="vide">Aucune élève inscrite pour le moment. Clique sur « Ajouter une élève ».</p>'}
    </section>
  `);

  racine.querySelector('#ajouter').addEventListener('click', () => {
    const lien = location.origin + location.pathname;
    const message = `Coucou ! Voici ton espace Booty Flow : ${lien}\nCrée ton compte avec « Créer mon compte », puis ajoute l'app sur ton écran d'accueil.`;
    const f = fenetre('Ajouter une élève', `
      <p>Envoie ce message à ton élève (SMS, WhatsApp, Instagram…). Elle crée son compte et apparaît automatiquement dans ta liste.</p>
      <textarea readonly rows="4" class="message-invitation">${esc(message)}</textarea>
      <button class="bouton-principal" id="copier">COPIER LE MESSAGE</button>
      ${MODE === 'demo' ? '<p class="petit">Mode démo : l\'inscription fonctionne mais reste sur cet appareil.</p>' : ''}`);
    f.querySelector('#copier').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(message); toast('Message copié !'); }
      catch (e) { f.querySelector('textarea').select(); toast('Sélectionne le texte et copie-le.'); }
    });
  });
  racine.querySelectorAll('[data-valider]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const formule = new FormData(f).get('formule');
    await pendant(ev.submitter, 'Validation…', () => api.updateProfile(f.dataset.valider, { compte_valide: true, formule, statut_abonnement: 'actif' }));
    toast(`Compte validé (${FORMULES[formule]}).`);
    tableau(racine, profil);
  }));
  carteRappels(racine.querySelector('#zone-rappels'), profil);
}

// ───────────── Abonnées « Booty Flow App » ─────────────
let filtreAbonnees = 'toutes';
let rechercheAbonnees = '';
async function abonnees(racine, profil) {
  const toutes = (await api.listEleves()).filter((e) => compteValide(e) && estApp(e));
  // Plateau : charges des exercices principaux de son cycle en cours qui ne montent plus depuis 4 semaines
  const enPlateau = new Set();
  try {
    const [profilsApp, charges] = await Promise.all([api.listProfilsApp(), api.listCharges()]);
    const programmes = new Map();
    for (const pa of profilsApp.filter((x) => x.programme_id)) {
      if (!programmes.has(pa.programme_id)) programmes.set(pa.programme_id, await api.getProgrammeApp(pa.programme_id));
      const cycle = programmes.get(pa.programme_id)?.cycles.find((c) => c.numero === (pa.cycle_numero || 1));
      if (cycle && detecterPlateau(charges.filter((c) => c.eleve_id === pa.eleve_id), exercicesPrincipaux(cycle.seances)).plateau) enPlateau.add(pa.eleve_id);
    }
  } catch (e) { /* pas de badge si les données manquent */ }
  const compte = (st) => toutes.filter((e) => statutDe(e) === st).length;
  const q = rechercheAbonnees.trim().toLowerCase();
  const visibles = toutes
    .filter((e) => filtreAbonnees === 'toutes' || statutDe(e) === filtreAbonnees)
    .filter((e) => !q || `${e.prenom} ${e.email}`.toLowerCase().includes(q))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const couleur = { actif: VERT, resilie: ORANGE, expire: GRIS };
  const filtre = (cle, texte) => `<button class="filtre${filtreAbonnees === cle ? ' actif' : ''}" data-filtre="${cle}">${texte}</button>`;
  const lignes = visibles.map((e) => `<a href="#/coach/eleve/${esc(e.id)}" class="tableau-ligne lignes-abonnees">
      <span class="cellule-nom">${initiale(e.prenom)}<span><strong>${esc(e.prenom)}</strong>${enPlateau.has(e.id) ? badge('PLATEAU', ORANGE) : ''}<br><span class="petit">${esc(e.email || '')}</span></span></span>
      <span class="statut" style="color:${couleur[statutDe(e)]}">${STATUTS[statutDe(e)]}${statutDe(e) !== 'expire' && !accesOuvert(e) ? ' (fin dépassée)' : ''}</span>
      <span class="gris">${dateCourte(e.created_at)}</span>
      <span class="gris">${e.derniere_activite ? dateCourte(e.derniere_activite) : '—'}</span>
      <span class="gris">${e.fin_acces ? dateCourte(e.fin_acces) : '—'}</span>
      <span class="gris" aria-hidden="true">${icone('chevron', 20)}</span>
    </a>`).join('');
  racine.innerHTML = page(profil, 'coach/abonnees', titre('Abonnées Booty Flow App') + `
    <div class="grille-stats">
      <div class="carte stat"><span class="petit">Actives</span><strong>${compte('actif')}</strong></div>
      <div class="carte stat"><span class="petit">Résiliées (accès en cours)</span><strong>${compte('resilie')}</strong></div>
      <div class="carte stat"><span class="petit">Expirées</span><strong>${compte('expire')}</strong></div>
      <div class="carte stat"><span class="petit">Total</span><strong>${toutes.length}</strong></div>
    </div>
    <div class="ligne-filtres">
      <div class="filtres">${filtre('toutes', 'Toutes')}${filtre('actif', 'Actives')}${filtre('resilie', 'Résiliées')}${filtre('expire', 'Expirées')}</div>
      <input type="search" id="recherche" placeholder="Rechercher un prénom, un e-mail…" value="${esc(rechercheAbonnees)}" aria-label="Rechercher une abonnée">
    </div>
    <section class="carte tableau">
      <div class="tableau-tete lignes-abonnees"><span>ABONNÉE</span><span>STATUT</span><span>INSCRIPTION</span><span>DERNIÈRE ACTIVITÉ</span><span>FIN D'ACCÈS</span><span></span></div>
      ${lignes || '<p class="vide">Aucune abonnée pour le moment. Elles apparaissent ici automatiquement après leur achat sur Systeme.io.</p>'}
    </section>
    <p class="petit">Pour faire passer une abonnée en coaching : ouvre sa fiche et change sa formule. Elle garde tout son historique.
      « Plateau » : ses charges principales ne montent plus depuis 4 semaines (elle voit un message pour réserver un Audit).</p>
  `);
  racine.querySelectorAll('[data-filtre]').forEach((b) => b.addEventListener('click', () => {
    filtreAbonnees = b.dataset.filtre;
    abonnees(racine, profil);
  }));
  const champ = racine.querySelector('#recherche');
  champ.addEventListener('input', () => {
    rechercheAbonnees = champ.value;
    clearTimeout(champ.attente);
    champ.attente = setTimeout(async () => {
      await abonnees(racine, profil);
      const nouveau = racine.querySelector('#recherche');
      nouveau.focus();
      nouveau.setSelectionRange(nouveau.value.length, nouveau.value.length);
    }, 250);
  });
}

// ───────────── Journal des webhooks Systeme.io ─────────────
const STATUTS_WEBHOOK = { traite: ['Traité', VERT], ignore: ['Ignoré', GRIS], erreur: ['Erreur', ORANGE], refuse: ['Refusé', ORANGE], en_cours: ['En cours', GRIS] };
const EVENEMENTS = { vente: 'New sale', annulation: 'Sale canceled', inconnu: 'Autre' };
async function webhooks(racine, profil) {
  const liste = await api.listWebhooks();
  const heure = (v) => new Date(v).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const lignes = liste.map((w) => {
    const [st, couleur] = STATUTS_WEBHOOK[w.statut] || [w.statut, GRIS];
    return `<button class="tableau-ligne lignes-webhooks" data-webhook="${esc(w.id)}">
      <span class="gris">${heure(w.recu_le)}</span>
      <span><strong>${esc(EVENEMENTS[w.evenement] || w.evenement || '—')}</strong></span>
      <span class="gris">${esc(w.email || '—')}</span>
      <span class="statut" style="color:${couleur}">${esc(st)}</span>
      <span class="petit">${esc(w.message || '')}</span>
    </button>`;
  }).join('');
  racine.innerHTML = page(profil, 'coach/webhooks', `
    <div class="bureau-tete"><div><div class="surtitre">ABONNÉES BOOTY FLOW APP</div><h1>Journal Systeme.io</h1></div></div>
    <p class="petit">Chaque webhook reçu de Systeme.io, avec ce que l'app en a fait. Clique sur une ligne pour voir le contenu brut envoyé par Systeme.io.</p>
    <section class="carte tableau">
      <div class="tableau-tete lignes-webhooks"><span>REÇU LE</span><span>ÉVÉNEMENT</span><span>E-MAIL</span><span>RÉSULTAT</span><span>DÉTAIL</span></div>
      ${lignes || '<p class="vide">Aucun webhook reçu pour le moment.</p>'}
    </section>`);
  racine.querySelectorAll('[data-webhook]').forEach((b) => b.addEventListener('click', () => {
    const w = liste.find((x) => x.id === b.dataset.webhook);
    fenetre(`${EVENEMENTS[w.evenement] || 'Webhook'} · ${heure(w.recu_le)}`, `
      <p class="petit">Adresse IP : ${esc(w.ip || 'inconnue')} · Résultat : ${esc(w.message || w.statut)}</p>
      <div class="surtitre-carte">CONTENU REÇU</div>
      <pre class="json">${esc(JSON.stringify(w.contenu, null, 2))}</pre>
      <details><summary class="petit">En-têtes</summary><pre class="json">${esc(JSON.stringify(w.entetes, null, 2))}</pre></details>`);
  }));
}

// ───────────── Fiche élève ─────────────
const ONGLETS_FICHE = [['suivi', 'Suivi'], ['training', 'Training'], ['nutrition', 'Nutrition'], ['videos', 'Vidéos'], ['bilans', 'Bilans'], ['charges', 'Charges'], ['competition', 'Compétition']];

async function fiche(racine, profil, [eleveId, onglet = 'suivi']) {
  const e = await api.getProfile(eleveId);
  if (!e) { racine.innerHTML = page(profil, 'coach', titre('Élève introuvable')); return; }
  const app = estApp(e);
  const onglets = ONGLETS_FICHE
    .filter(([cle]) => cle !== 'competition' || e.competitrice)
    .filter(([cle]) => !app || ['suivi', 'charges'].includes(cle))
    .map(([cle, nom]) => `<a href="#/coach/eleve/${esc(e.id)}/${cle}" class="filtre${cle === onglet ? ' actif' : ''}">${nom}</a>`).join('');

  racine.innerHTML = page(profil, app ? 'coach/abonnees' : 'coach', `
    <div class="bureau-tete"><div class="ligne-auteur">
      <a href="#/${app ? 'coach/abonnees' : 'coach'}" class="bouton-rond" aria-label="Retour à la liste">${icone('retour', 20)}</a>
      ${initiale(e.prenom)}<div><div class="surtitre">${app ? 'ABONNÉE APP' : `FICHE ÉLÈVE · ${esc(FORMULES[formuleDe(e)].toUpperCase())}`}</div><h1>${esc(e.prenom)}</h1></div></div>
      <div class="bureau-actions"><span class="petit">${esc(e.email || '')}</span>
        ${app ? '' : `<a href="#/coach/messages/${esc(e.id)}" class="bouton-contour compact">${icone('chat', 16)}Écrire</a>`}</div></div>
    <div class="filtres">${onglets}</div>
    <div id="onglet"></div>
  `);
  const zone = racine.querySelector('#onglet');
  const recharger = () => fiche(racine, profil, [eleveId, onglet]);
  await ({ suivi: ficheSuivi, training: ficheTraining, nutrition: ficheNutrition, videos: ficheVideos, bilans: ficheBilans, charges: ficheCharges, competition: ficheCompetition }[onglet] || ficheSuivi)(zone, e, recharger);
}

async function ficheSuivi(zone, e, recharger) {
  const bilansEleve = await api.listBilans(e.id);
  const pas = intervalleBilan(e);
  const prochain = prochainWeekendBilan(departBilans(e, bilansEleve), bilansEleve, pas);
  const app = estApp(e);
  const dateInput = (v) => (v ? String(v).slice(0, 10) : '');
  // Tant que supabase/formules.sql n'a pas été lancé, la base n'a pas ces champs : on ne les affiche pas
  const baseAJour = 'formule' in e;
  const abonnements = await api.compterAbonnements(e.id).catch(() => null);
  zone.innerHTML = `<form class="formulaire carte large" id="form-suivi">
    ${baseAJour ? `<fieldset class="bloc-formule">
      <legend class="surtitre-carte">FORMULE ET ACCÈS</legend>
      <div class="grille-2">
        <label>Formule<select name="formule">${Object.entries(FORMULES).map(([v, t]) => `<option value="${v}"${formuleDe(e) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Statut<select name="statut_abonnement">${Object.entries(STATUTS).map(([v, t]) => `<option value="${v}"${statutDe(e) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      ${app ? `<div class="grille-2">
        <label>Dernier paiement<input name="dernier_paiement" type="date" value="${dateInput(e.dernier_paiement)}"></label>
        <label>Fin d'accès<input name="fin_acces" type="date" value="${dateInput(e.fin_acces)}"></label>
      </div>` : ''}
      <p class="petit">Changer la formule ne supprime rien : charges, mensurations, photos et historique sont gardés.
        ${app ? 'Statut et dates sont mis à jour automatiquement par Systeme.io.' : '« Expiré » coupe l\'accès à son espace (ses données restent gardées).'}</p>
    </fieldset>` : ''}
    <label>Prénom<input name="prenom" value="${esc(e.prenom)}" required></label>
    ${app ? '' : `<label>Objectif<input name="objectif" value="${esc(e.objectif || '')}" placeholder="Ex. : Galber le bas du corps"></label>
    ${'debut_coaching' in e ? `<div class="grille-2">
      <label>Entrée en coaching<input name="debut_coaching" type="date" value="${dateInput(e.debut_coaching)}"></label>
      <label>Durée<select name="semaines_total">${[[13, '3 mois (13 semaines)'], [26, '6 mois (26 semaines)'], [52, '12 mois (52 semaines)']]
        .concat([[13, 26, 52].includes(Number(e.semaines_total)) ? null : [Number(e.semaines_total), `${e.semaines_total} semaines`]].filter(Boolean))
        .map(([v, t]) => `<option value="${v}"${Number(e.semaines_total) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    <p class="petit">${e.debut_coaching ? (finCoaching(e).jours <= 0 ? `<strong style="color:${ORANGE}">Coaching terminé le ${dateAvecJour(finCoaching(e).fin)}</strong><br>` : `Aujourd'hui : <strong>semaine ${semaineCoaching(e)} sur ${e.semaines_total}</strong> · fin le ${dateAvecJour(finCoaching(e).fin)}<br>`) : ''}La semaine avance toute seule chaque semaine à partir de la date d'entrée : rien à mettre à jour.</p>`
    : `<div class="grille-2">
      <label>Semaine actuelle<input name="semaine" type="number" min="1" value="${e.semaine}"></label>
      <label>Sur (semaines)<input name="semaines_total" type="number" min="1" value="${e.semaines_total}"></label>
    </div>`}
    ${app ? '' : `<p class="petit">${pas === 7 ? 'Bilan chaque week-end' : 'Formule Autonomie : bilan un week-end sur quatre (une fois par mois)'}, à envoyer le samedi ou le dimanche : rien à régler, la date se met à jour toute seule.
      ${prochain ? `<br>Prochain bilan : <strong>${texteWeekendBilan(prochain)}</strong>` : ''}
      ${abonnements === null ? '' : `<br>Rappels sur son téléphone : <strong>${abonnements ? `activés${abonnements > 1 ? ` (${abonnements} appareils)` : ''}` : 'pas encore activés'}</strong>`}
      <br>Sans bilan le samedi ni le dimanche, elle reçoit un rappel le dimanche à 18 h puis le lundi à 9 h.</p>`}
    <label>Message du jour (affiché sur son accueil)<textarea name="message_coach" rows="4">${esc(e.message_coach || '')}</textarea></label>
    <label class="case"><input type="checkbox" name="competitrice" ${e.competitrice ? 'checked' : ''}><span>Compétitrice (active l'onglet Posing)</span></label>`}
    <button class="bouton-principal" type="submit">ENREGISTRER</button>
  </form>`;
  if (app) {
    zone.insertAdjacentHTML('beforeend', '<div id="programme-abonnee"></div><div id="suivi-abonnee"></div>');
    blocProgrammeAbonnee(zone.querySelector('#programme-abonnee'), e);
    blocSuiviAbonnee(zone.querySelector('#suivi-abonnee'), e);
  }
  zone.querySelector('#form-suivi').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target);
    const dateOuNull = (k) => (d.get(k) ? new Date(`${d.get(k)}T12:00:00`).toISOString() : null);
    await pendant(ev.submitter, 'Enregistrement…', () => api.updateProfile(e.id, {
      ...(baseAJour ? { formule: d.get('formule'), statut_abonnement: d.get('statut_abonnement') } : {}),
      ...(app ? { dernier_paiement: dateOuNull('dernier_paiement'), fin_acces: dateOuNull('fin_acces') } : {
        objectif: d.get('objectif').trim(),
        ...('debut_coaching' in e ? { debut_coaching: d.get('debut_coaching') || null } : { semaine: Number(d.get('semaine')) || 1 }),
        semaines_total: Number(d.get('semaines_total')) || 12,
        prochain_bilan: null, // ancienne date de bilan : plus utilisée (bilan chaque week-end)
        message_coach: d.get('message_coach').trim(),
        competitrice: d.get('competitrice') === 'on'
      }),
      prenom: d.get('prenom').trim()
    }));
    toast('Fiche enregistrée.');
    recharger();
  });
}

function ligneRepas(r = {}) {
  return `<div class="ligne-repas">
    <input name="heure" value="${esc(r.heure || '')}" placeholder="7h30" aria-label="Heure">
    <input name="nom" value="${esc(r.nom || '')}" placeholder="Petit-déjeuner" aria-label="Repas">
    <input name="details" value="${esc(r.details || '')}" placeholder="Aliments et quantités" aria-label="Détails">
    <button type="button" class="bouton-icone" data-suppr aria-label="Supprimer ce repas">${icone('poubelle', 18)}</button>
  </div>`;
}

async function ficheNutrition(zone, e, recharger) {
  const n = (await api.getNutrition(e.id)) || { repas: [] };
  const nb = (nom, libelle, val) => `<label>${libelle}<input name="${nom}" type="number" min="0" value="${val ?? ''}"></label>`;
  zone.innerHTML = `<form class="formulaire carte large" id="form-nutri">
    ${n.pdf_chemin ? `<div class="pdf-actuel">
      <div>${icone('doc', 22, 'var(--accent)')}<span><strong>PDF actuel de ${esc(e.prenom)}</strong><span class="petit">Celui que ton élève voit dans son plan nutrition</span></span></div>
      <div class="pdf-actions">
        <a class="bouton-principal compact" data-ouvrir="${esc(n.pdf_chemin)}" target="_blank" rel="noopener" aria-disabled="true">${icone('doc', 16)}OUVRIR LE PDF</a>
        <a class="bouton-contour compact" data-telecharger="${esc(n.pdf_chemin)}" data-nom="${esc(`plan-nutrition-${e.prenom || 'eleve'}.pdf`)}" aria-disabled="true">${icone('telecharger', 16)}Télécharger</a>
      </div>
    </div>` : ''}
    <label>Plan complet en PDF ${n.pdf_chemin ? '(un PDF est déjà en ligne, en choisir un autre le remplace)' : '(facultatif)'}<input name="pdf" type="file" accept="application/pdf"></label>
    <p class="petit">Quand tu choisis un PDF, l'app y cherche les calories et les macros et remplit les cases ci-dessous. Vérifie puis enregistre.</p>
    <div id="statut-pdf" class="statut-pdf" hidden></div>
    <div class="grille-3">
      <label>Type de jour<input name="type_jour" value="${esc(n.type_jour || 'Jour entraînement')}"></label>
      ${nb('kcal', 'Calories (kcal)', n.kcal)}
    </div>
    <div class="grille-3">${nb('proteines', 'Protéines (g)', n.proteines)}${nb('glucides', 'Glucides (g)', n.glucides)}${nb('lipides', 'Lipides (g)', n.lipides)}</div>
    <p class="petit indice-kcal" id="indice-kcal"></p>
    <div class="surtitre-carte">REPAS</div>
    <div id="repas">${(n.repas.length ? n.repas : [{}]).map(ligneRepas).join('')}</div>
    <button type="button" class="bouton-contour" id="ajout-repas">${icone('plus', 18)}Ajouter un repas</button>
    <div class="grille-3">
      <label class="deux-colonnes">Dernier ajustement<input name="ajustement" value="${esc(n.ajustement || '')}" placeholder="Ex. : +100 kcal les jours d'entraînement"></label>
      <label>Date<input name="ajustement_date" type="date" value="${esc(n.ajustement_date || '')}"></label>
    </div>
    <button class="bouton-principal" type="submit">ENREGISTRER LE PLAN</button>
  </form>`;

  const liste = zone.querySelector('#repas');
  zone.querySelector('#ajout-repas').addEventListener('click', () => liste.insertAdjacentHTML('beforeend', ligneRepas()));
  liste.addEventListener('click', (ev) => ev.target.closest('[data-suppr]')?.parentElement.remove());

  // Calories recalculées depuis les macros (4 kcal/g protéines et glucides, 9 kcal/g lipides)
  const champ = (nom) => zone.querySelector(`[name=${nom}]`);
  const indice = zone.querySelector('#indice-kcal');
  function majIndice() {
    const v = (nom) => Number(champ(nom).value) || 0;
    if (!v('proteines') && !v('glucides') && !v('lipides')) { indice.innerHTML = ''; return; }
    const calcul = kcalDepuisMacros({ proteines: v('proteines'), glucides: v('glucides'), lipides: v('lipides') });
    const ecartKcal = v('kcal') ? Math.abs(calcul - v('kcal')) : null;
    indice.innerHTML = `D'après les macros : <strong>${calcul} kcal</strong>${ecartKcal != null && ecartKcal > 50 ? ` (tu as noté ${v('kcal')} kcal)` : ''}
      ${ecartKcal === null || ecartKcal > 50 ? '<button type="button" class="lien" id="utiliser-kcal">Utiliser ce total</button>' : ' ✓'}`;
    indice.querySelector('#utiliser-kcal')?.addEventListener('click', () => { champ('kcal').value = calcul; majIndice(); });
  }
  ['kcal', 'proteines', 'glucides', 'lipides'].forEach((nom) => champ(nom).addEventListener('input', majIndice));
  majIndice();

  brancherFichiers(zone);

  // Lecture des macros dans le PDF choisi
  const statut = zone.querySelector('#statut-pdf');
  champ('pdf').addEventListener('change', async () => {
    const fichier = champ('pdf').files[0];
    if (!fichier) { statut.hidden = true; return; }
    statut.hidden = false;
    statut.className = 'statut-pdf';
    statut.textContent = 'Lecture du PDF…';
    try {
      const m = await lireMacrosPdf(fichier);
      const trouves = ['kcal', 'proteines', 'glucides', 'lipides'].filter((k) => m[k] != null);
      trouves.forEach((k) => {
        champ(k).value = m[k];
        champ(k).classList.add('rempli-auto');
      });
      majIndice();
      if (trouves.length) {
        const noms = { kcal: `${m.kcal} kcal${m.kcalCalculees ? ' (calculées)' : ''}`, proteines: `P ${m.proteines} g`, glucides: `G ${m.glucides} g`, lipides: `L ${m.lipides} g` };
        const libelles = { kcal: 'les calories', proteines: 'les protéines', glucides: 'les glucides', lipides: 'les lipides' };
        const manquants = ['kcal', 'proteines', 'glucides', 'lipides'].filter((k) => m[k] == null);
        if (manquants.length) statut.classList.add('attention');
        else statut.classList.add('ok');
        statut.innerHTML = `${icone('check', 16)} Trouvé dans le PDF : <strong>${trouves.map((k) => noms[k]).join(' · ')}</strong>.
          ${manquants.length ? `<br>Pas de total journalier pour ${manquants.map((k) => libelles[k]).join(', ')} : ces cases gardent l'ancienne valeur, corrige-les à la main.` : ''}
          Vérifie puis clique sur « Enregistrer le plan ».`;
      } else {
        statut.classList.add('attention');
        statut.textContent = m.texteTrouve
          ? "Je n'ai pas trouvé les calories ni les macros dans ce PDF. Remplis-les à la main (le PDF sera bien envoyé)."
          : "Ce PDF est une image (scan) : impossible d'y lire les macros. Remplis-les à la main (le PDF sera bien envoyé).";
      }
    } catch (err) {
      statut.classList.add('attention');
      statut.textContent = "Impossible de lire ce PDF. Remplis les macros à la main (le PDF sera bien envoyé).";
    }
  });

  zone.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target);
    const num = (k) => (d.get(k) === '' ? null : Number(d.get(k)));
    const repas = [...liste.querySelectorAll('.ligne-repas')]
      .map((l) => ({ heure: l.querySelector('[name=heure]').value.trim(), nom: l.querySelector('[name=nom]').value.trim(), details: l.querySelector('[name=details]').value.trim() }))
      .filter((r) => r.nom || r.details);
    const pdf = d.get('pdf')?.size ? d.get('pdf') : null;
    await pendant(ev.submitter, 'Enregistrement…', () => api.saveNutrition(e.id, {
      type_jour: d.get('type_jour').trim(), kcal: num('kcal'), proteines: num('proteines'), glucides: num('glucides'),
      lipides: num('lipides'), repas, ajustement: d.get('ajustement').trim(), ajustement_date: d.get('ajustement_date') || null
    }, pdf));
    toast('Plan nutrition enregistré.');
    recharger();
  });
}

// Carte vidéo côté coach : lecture + zone de correction
function carteCorrection(v, avecPrenom) {
  const corrige = v.statut === 'corrige';
  const gardees = v.retour_photos || [];
  return `<article class="carte correction">
    ${v.chemin || !v.photos?.length
    ? `<button class="vignette" data-video="${esc(v.id)}" aria-label="Voir la vidéo ${esc(v.exercice)}">${icone('lecture', 20, '#E3C8FF', true)}</button>`
    : `<span class="vignette" aria-hidden="true">${icone('photo', 20, '#E3C8FF')}</span>`}
    <div class="correction-texte">
      <div class="ligne-entre"><strong>${avecPrenom ? `${esc(v.prenom || '')} · ` : ''}${esc(v.exercice)}</strong>
        ${corrige ? badge('Corrigé', VERT) : badge(v.type === 'posing' ? 'Posing à corriger' : 'À corriger', ORANGE)}</div>
      <div class="petit">Envoyée le ${dateCourte(v.created_at)}${v.photos?.length ? ` · ${v.photos.length} photo${v.photos.length > 1 ? 's' : ''}` : ''}</div>
      ${grillePhotos(v.photos)}
      <form class="formulaire-ligne" data-corriger="${esc(v.id)}">
        <textarea name="retour" rows="2" placeholder="${v.type === 'posing' ? 'Ton retour : transitions, sourire, angle, tenue de la pose…' : 'Ton retour : placement, amplitude, respiration…'}" aria-label="Ton retour">${esc(v.retour || '')}</textarea>
        ${v.retour_audio ? `<div class="vocal-existant">${vocalRetour(v.retour_audio, v.retour_audio_duree)}
          <label class="case petit"><input type="checkbox" name="suppr_audio"><span>Supprimer ce vocal</span></label></div>` : ''}
        <div class="zone-vocal-correction" data-vocal-correction></div>
        ${gardees.length ? `<div class="petit">Tes photos envoyées</div>
        <div class="grille-photos-retour" data-photos-gardees>${gardees.map((c) => `<span class="miniature-retour">
          <span class="photo-cadre" data-chemin="${esc(c)}">Photo</span>
          <button type="button" class="retirer" data-retirer="${esc(c)}" aria-label="Retirer cette photo">${icone('croix', 14)}</button></span>`).join('')}</div>` : ''}
        <label class="choix-video">${icone('photo', 18, 'var(--accent)')}<span>Ajouter des photos (facultatif)</span>
          <input type="file" name="photos" accept="image/*" multiple></label>
        <label class="choix-video">${icone('video', 18, 'var(--accent)')}<span>${v.retour_chemin ? 'Remplacer ma vidéo de correction' : 'Ajouter une vidéo de correction (facultatif)'}</span>
          <input type="file" name="fichier" accept="video/*"></label>
        <label class="champ-lien">${icone('lecture', 18, 'var(--accent)')}<input type="url" name="lien" inputmode="url" value="${esc(v.retour_lien || '')}"
          placeholder="Ou colle un lien YouTube (vidéo non répertoriée)" aria-label="Lien de ta vidéo de correction"></label>
        <div class="actions-correction">
          ${v.retour_chemin || v.retour_lien ? `<button type="button" class="bouton-contour compact" data-voir-correction="${esc(v.id)}">${icone('lecture', 16)}Voir ma vidéo</button>` : ''}
          <button class="bouton-principal compact" type="submit">${corrige ? 'MODIFIER' : 'ENVOYER LA CORRECTION'}</button>
        </div>
      </form>
    </div></article>`;
}

// Vidéo envoyée par la coach (démonstration de posing…) : pas de correction, suppression possible
function carteVideoCoach(v, avecPrenom = true) {
  return `<article class="carte correction">
    <button class="vignette" data-video="${esc(v.id)}" aria-label="Voir la vidéo ${esc(v.exercice)}">${icone('lecture', 20, '#E3C8FF', true)}</button>
    <div class="correction-texte">
      <div class="ligne-entre"><strong>${avecPrenom ? `Pour ${esc(v.prenom || '')} · ` : ''}${esc(v.exercice)}</strong>${badge('Envoyée par toi')}</div>
      <div class="petit">Envoyée le ${dateCourte(v.created_at)}</div>
      ${v.retour ? `<p class="texte-video">« ${esc(v.retour)} »</p>` : ''}
      <div class="actions-correction">
        <button type="button" class="bouton-contour compact" data-supprimer-video="${esc(v.id)}">${icone('poubelle', 16)}Supprimer</button>
      </div>
    </div></article>`;
}

function brancherVideosCoach(zone, videos, apres) {
  zone.querySelectorAll('[data-supprimer-video]').forEach((b) => b.addEventListener('click', async () => {
    const v = videos.find((x) => x.id === b.dataset.supprimerVideo);
    if (!confirm(`Supprimer « ${v.exercice} » ? ${v.prenom || 'Ton élève'} ne la verra plus.`)) return;
    await pendant(b, 'Suppression…', () => api.supprimerVideo(v));
    toast('Vidéo supprimée.');
    apres();
  }));
}

// Envoi d'une vidéo de posing par la coach à une compétitrice
function formulaireVideoCoach(eleves, apres, eleveChoisie = '') {
  if (!eleves.length) {
    toast('Aucune compétitrice : coche « Compétitrice » dans la fiche d\'une élève.', true);
    return;
  }
  const f = fenetre('Envoyer une vidéo de posing', `<form class="formulaire" id="form-video-coach">
      <label>Pour<select name="eleve" required>${eleves.map((e) =>
        `<option value="${esc(e.id)}"${e.id === eleveChoisie ? ' selected' : ''}>${esc(e.prenom)}</option>`).join('')}</select></label>
      <label>Titre<input name="exercice" required placeholder="Ex. : Pose 3 · Dos, démonstration"></label>
      <label>Ta vidéo (fichier de 50 Mo maximum)<input name="fichier" type="file" accept="video/*"></label>
      <label>Ou un lien YouTube (vidéo non répertoriée)<input name="lien" type="url" inputmode="url" placeholder="https://youtu.be/…"></label>
      <label>Message (facultatif)<textarea name="texte" rows="3" placeholder="Ex. : Regarde l'ouverture des dorsaux et la transition vers la pose suivante."></textarea></label>
      <p class="petit">Vidéo trop lourde ? Mets-la sur YouTube en « non répertoriée » et colle le lien : elle s'affichera directement dans l'app. Ta compétitrice la retrouve dans son onglet Posing.</p>
      <button class="bouton-principal" type="submit">${icone('avion', 18)}ENVOYER</button>
    </form>`);
  f.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target);
    const fichier = d.get('fichier')?.size ? d.get('fichier') : null;
    const lien = d.get('lien').trim();
    if (!fichier && !lien) {
      toast('Ajoute ta vidéo ou colle un lien YouTube.', true);
      return;
    }
    if (lien && !lienValide(lien)) {
      toast('Ce lien ne semble pas valide. Copie-le depuis YouTube avec « Partager » puis « Copier le lien ».', true);
      return;
    }
    await pendant(ev.submitter, fichier ? 'Envoi de la vidéo…' : 'Envoi…', async () => api.envoyerVideoCoach({
      eleveId: d.get('eleve'), type: 'posing', exercice: d.get('exercice').trim(), file: await videoPrete(fichier, ev.submitter),
      lien: fichier ? null : lien, texte: d.get('texte').trim()
    }));
    fermerFenetre();
    toast('Vidéo envoyée !');
    apres();
  });
}

function brancherCorrections(zone, videos, apres) {
  zone.querySelectorAll('[data-video]').forEach((b) => b.addEventListener('click', async () => {
    const v = videos.find((x) => x.id === b.dataset.video);
    if (!v.chemin && v.retour_lien) { fenetre(`${v.prenom || ''} · ${v.exercice}`, lecteurLien(v.retour_lien, v.exercice)); return; }
    const url = await api.mediaUrl(v.chemin);
    fenetre(`${v.prenom || ''} · ${v.exercice}`, url
      ? `<video src="${esc(url)}" controls playsinline class="lecteur"></video>`
      : '<p class="vide">Pas de fichier vidéo pour cet exemple de démo.</p>');
  }));
  zone.querySelectorAll('[data-voir-correction]').forEach((b) => b.addEventListener('click', async () => {
    const v = videos.find((x) => x.id === b.dataset.voirCorrection);
    if (v.retour_lien && !v.retour_chemin) { fenetre(`Ma correction · ${v.exercice}`, lecteurLien(v.retour_lien, v.exercice)); return; }
    const url = await api.mediaUrl(v.retour_chemin);
    fenetre(`Ma correction · ${v.exercice}`, url
      ? `<video src="${esc(url)}" controls playsinline class="lecteur"></video>`
      : '<p class="vide">Vidéo indisponible.</p>');
  }));
  zone.querySelectorAll('.choix-video input[name=fichier]').forEach((entree) => entree.addEventListener('change', () => {
    const choisie = entree.files[0];
    entree.parentElement.classList.toggle('choisie', !!choisie);
    if (choisie) entree.previousElementSibling.textContent = choisie.name;
  }));
  brancherRetours(zone);
  chargerPhotos(zone);
  zone.querySelectorAll('[data-corriger]').forEach((f) => {
    const vocal = enregistreurVocal(f.querySelector('[data-vocal-correction]'));
    const entreePhotos = f.querySelector('[name=photos]');
    suivreChoixPhotos(entreePhotos, 'Ajouter des photos (facultatif)');
    let gardees = [...(videos.find((x) => x.id === f.dataset.corriger)?.retour_photos || [])];
    const zoneGardees = f.querySelector('[data-photos-gardees]');
    if (zoneGardees) {
      afficherPhotos(zoneGardees);
      zoneGardees.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-retirer]');
        if (!btn) return;
        gardees = gardees.filter((c) => c !== btn.dataset.retirer);
        btn.parentElement.remove();
      });
    }
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = videos.find((x) => x.id === f.dataset.corriger);
      const d = new FormData(f);
      const retour = d.get('retour').trim();
      const fichier = d.get('fichier')?.size ? d.get('fichier') : null;
      const audio = vocal.fichier();
      const supprimerAudio = d.get('suppr_audio') === 'on';
      const gardeAudio = v.retour_audio && !supprimerAudio;
      const choisies = [...entreePhotos.files];
      const lien = d.get('lien').trim();
      if (lien && !lienValide(lien)) {
        toast('Ce lien ne semble pas valide. Copie-le depuis YouTube avec « Partager » puis « Copier le lien ».', true);
        return;
      }
      if (!retour && !fichier && !lien && !audio && !v.retour_chemin && !gardeAudio && !choisies.length && !gardees.length) {
        toast('Écris un retour, enregistre un vocal, ajoute des photos, une vidéo ou un lien.', true);
        return;
      }
      await pendant(ev.submitter, fichier ? 'Envoi de la vidéo…' : 'Envoi…', async () =>
        api.correctVideo(v.id, retour, await videoPrete(fichier, ev.submitter), v.eleve_id, {
          audio, duree: vocal.duree(), supprimerAudio, photos: await preparerPhotos(choisies), photosGardees: gardees, lien
        }));
      toast('Correction envoyée.');
      apres();
    });
  });
}

async function ficheVideos(zone, e, recharger) {
  const videos = await api.listVideos({ eleveId: e.id });
  zone.innerHTML = `${e.competitrice ? `<button class="bouton-contour compact" id="video-coach">${icone('video', 16)}Envoyer une vidéo de posing</button>` : ''}
    <div class="pile">${videos.map((v) => (v.de_coach ? carteVideoCoach(v, false) : carteCorrection(v, false))).join('') || '<p class="vide">Aucune vidéo envoyée.</p>'}</div>`;
  brancherCorrections(zone, videos, recharger);
  brancherVideosCoach(zone, videos, recharger);
  zone.querySelector('#video-coach')?.addEventListener('click', () => formulaireVideoCoach([e], recharger, e.id));
}

function carteBilan(b, precedent) {
  const delta = (cle, unite) => (precedent && b[cle] != null && precedent[cle] != null ? ` <small class="lilas">${ecart(b[cle] - precedent[cle])} ${unite}</small>` : '');
  return `<article class="carte bilan${b.lu ? '' : ' non-lu'}">
    <div class="ligne-entre"><strong>${b.prenom ? `${esc(b.prenom)} · ` : ''}Bilan du ${dateCourte(b.date)}</strong>
      ${b.lu ? badge('Lu', GRIS) : `<button class="bouton-contour compact" data-lu="${esc(b.id)}">Marquer comme lu</button>`}</div>
    <div class="grille-4 petit">
      <span>Poids <strong>${nombre(b.poids)} kg</strong>${delta('poids', 'kg')}</span>
      <span>Taille <strong>${nombre(b.taille)} cm</strong>${delta('taille', 'cm')}</span>
      <span>Hanches <strong>${nombre(b.hanches)} cm</strong>${delta('hanches', 'cm')}</span>
      <span>Cuisse <strong>${nombre(b.cuisse)} cm</strong>${delta('cuisse', 'cm')}</span>
    </div>
    ${etatHtml(b, precedent, { pourCoach: true })}
    ${b.ressenti ? `<p class="texte">« ${esc(b.ressenti)} »</p>` : ''}
    ${b.photo_face || b.photo_profil || b.photo_dos ? `<div class="grille-3">${['face', 'profil', 'dos'].map((c) =>
      `<figure class="photo"><div class="photo-cadre" data-chemin="${esc(b[`photo_${c}`] || '')}">—</div><figcaption>${c}</figcaption></figure>`).join('')}</div>` : ''}
    ${retourBilanHtml(b, { pourCoach: true })}
    <button class="bouton-${b.retour_le ? 'contour' : 'principal'} compact bouton-retour" data-repondre="${esc(b.id)}">
      ${icone('chat', 16)}${b.retour_le ? 'Modifier mon retour' : 'RÉPONDRE AU BILAN'}</button>
  </article>`;
}

// Retour de la coach sur un bilan : texte, photos (avant / après…) et vocal
function brancherReponses(zone, bilans, apres) {
  brancherRetours(zone);
  zone.querySelectorAll('[data-repondre]').forEach((bouton) => bouton.addEventListener('click', () => {
    const b = bilans.find((x) => x.id === bouton.dataset.repondre);
    let gardees = [...(b.retour_photos || [])];
    const f = fenetre(`Retour · ${b.prenom ? `${b.prenom} · ` : ''}bilan du ${dateCourte(b.date)}`, `<form class="formulaire">
      <label>Ton message<textarea name="texte" rows="4" placeholder="Ex. : Super semaine ! La taille baisse, on garde le cap…">${esc(b.retour || '')}</textarea></label>
      <div class="surtitre-carte">PHOTOS (AVANT / APRÈS, COMPARAISONS…)</div>
      <div class="grille-photos-retour" id="photos-gardees">${gardees.map((c) => `<span class="miniature-retour">
        <span class="photo-cadre" data-chemin="${esc(c)}">Photo</span>
        <button type="button" class="retirer" data-retirer="${esc(c)}" aria-label="Retirer cette photo">${icone('croix', 14)}</button></span>`).join('')}</div>
      <label class="choix-video">${icone('photo', 18, 'var(--accent)')}<span>Ajouter des photos</span>
        <input type="file" name="photos" accept="image/*" multiple></label>
      <div class="surtitre-carte">MESSAGE VOCAL</div>
      ${b.retour_audio ? `<label class="case"><input type="checkbox" name="suppr_audio"><span>Supprimer le vocal déjà envoyé</span></label>` : ''}
      <div id="zone-vocal"></div>
      <button class="bouton-principal" type="submit">${icone('avion', 18)}ENVOYER MON RETOUR</button>
    </form>`);
    const vocal = enregistreurVocal(f.querySelector('#zone-vocal'));
    afficherPhotos(f.querySelector('#photos-gardees'));
    f.querySelector('#photos-gardees').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-retirer]');
      if (!btn) return;
      gardees = gardees.filter((c) => c !== btn.dataset.retirer);
      btn.parentElement.remove();
    });
    const entree = f.querySelector('[name=photos]');
    entree.addEventListener('change', () => {
      const n = entree.files.length;
      entree.parentElement.classList.toggle('choisie', n > 0);
      entree.previousElementSibling.textContent = n ? `${n} photo${n > 1 ? 's' : ''} sélectionnée${n > 1 ? 's' : ''}` : 'Ajouter des photos';
    });
    f.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = new FormData(ev.target);
      const texte = d.get('texte').trim();
      const nouvelles = [...entree.files];
      const audio = vocal.fichier();
      if (!texte && !nouvelles.length && !gardees.length && !audio && !b.retour_audio) {
        toast('Écris un message, ajoute une photo ou un vocal.', true);
        return;
      }
      await pendant(ev.submitter, 'Envoi…', async () => {
        const photos = await Promise.all(nouvelles.map((p) => compresserImage(p)));
        await api.repondreBilan(b.id, b.eleve_id, {
          texte, photos, photosGardees: gardees, audio, duree: vocal.duree(), supprimerAudio: d.get('suppr_audio') === 'on'
        });
      });
      fermerFenetre();
      toast('Retour envoyé !');
      apres();
    });
  }));
}

function brancherLu(zone, apres) {
  zone.querySelectorAll('[data-lu]').forEach((b) => b.addEventListener('click', async () => {
    await pendant(b, '…', () => api.markBilanLu(b.dataset.lu));
    apres();
  }));
}

async function ficheBilans(zone, e, recharger) {
  const bilans = await api.listBilans(e.id);
  const cartes = bilans.map((b, i) => carteBilan(b, bilans[i - 1])).reverse().join('');
  const formes = bilans.map((b) => formeGlobale(b)).filter((v) => v != null);
  zone.innerHTML = `${bilans.length > 1 ? `<section class="carte large"><div class="surtitre-carte">POIDS</div>${courbe(bilans.map((b) => ({ valeur: b.poids })), { largeur: 640, hauteur: 140 })}</section>` : ''}
    ${formes.length > 1 ? `<section class="carte large"><div class="ligne-entre"><div class="surtitre-carte">FORME GLOBALE (ÉNERGIE, RÉCUPÉRATION, SOMMEIL, MOTIVATION)</div><span class="petit">sur 10</span></div>
      ${courbe(formes.map((v) => ({ valeur: v })), { largeur: 640, hauteur: 140, libelle: 'Évolution de la forme globale', unite: '/10' })}</section>` : ''}
    <div class="pile">${cartes || '<p class="vide">Aucun bilan pour le moment.</p>'}</div>`;
  brancherLu(zone, recharger);
  brancherReponses(zone, bilans, recharger);
  afficherPhotos(zone);
}

async function ficheCharges(zone, e) {
  zone.innerHTML = '<div class="large" id="charges-eleve"></div>';
  await blocCharges(zone.querySelector('#charges-eleve'), e.id, false);
}

// Training : programmes d'entraînement de l'élève (le plus récent = programme en cours)
async function ficheTraining(zone, e, recharger) {
  const programmes = await api.listProgrammes(e.id);
  zone.innerHTML = `<div class="pile large">
    <button class="bouton-principal" id="ajouter-programme">${icone('plus', 18)}AJOUTER UN PROGRAMME</button>
    <p class="petit">Le dernier programme ajouté devient le « programme en cours » de ${esc(e.prenom)}. Les précédents restent consultables.
      Elle voit un badge « Nouveau » dans son onglet « Plan personnalisé ».</p>
    ${programmes.map((p, i) => carteProgramme(p, { enCours: i === 0, modifiable: true })).join('')
      || `<p class="vide">Aucun programme pour ${esc(e.prenom)}. Ajoute son premier training !</p>`}
  </div>`;
  zone.querySelector('#ajouter-programme').addEventListener('click', () => formulaireProgramme(e, null, recharger));
  zone.querySelectorAll('[data-modifier-prog]').forEach((b) => b.addEventListener('click', () =>
    formulaireProgramme(e, programmes.find((p) => p.id === b.dataset.modifierProg), recharger)));
  zone.querySelectorAll('[data-supprimer-prog]').forEach((b) => b.addEventListener('click', async () => {
    const p = programmes.find((x) => x.id === b.dataset.supprimerProg);
    if (!confirm(`Supprimer « ${p.titre} » ? ${e.prenom} ne le verra plus.`)) return;
    await pendant(b, '…', () => api.deleteProgramme(p.id));
    toast('Programme supprimé.');
    recharger();
  }));
  brancherFichiers(zone);
}

function formulaireProgramme(e, p, recharger) {
  const f = fenetre(p ? 'Modifier le programme' : `Programme de ${e.prenom}`, `<form class="formulaire">
    <label>Titre<input name="titre" required value="${esc(p?.titre || '')}" placeholder="Ex. : Bloc 2 · Semaines 5 à 8"></label>
    <label>Consignes / séances (facultatif)<textarea name="description" rows="5" placeholder="Ex. : Séance A : Hip thrust 4×8, Squat bulgare 3×10…">${esc(p?.description || '')}</textarea></label>
    <div class="surtitre-carte">LE FICHIER DU PROGRAMME</div>
    <label class="choix-video">${icone('doc', 18, 'var(--accent)')}<span>${p?.chemin ? `Remplacer « ${esc(p.nom_fichier || 'le fichier')} »` : 'Choisir un fichier (PDF, image, Excel, Word…)'}</span>
      <input type="file" name="fichier" accept=".pdf,image/*,.xls,.xlsx,.csv,.numbers,.doc,.docx,.pages"></label>
    <label>Ou un lien (Google Drive, Google Sheets…)<input name="lien" type="url" inputmode="url" value="${esc(p?.lien || '')}" placeholder="https://…"></label>
    <p class="petit">Astuce : le PDF est le format le plus pratique, il s'ouvre sur tous les téléphones.</p>
    <button class="bouton-principal" type="submit">${p ? 'ENREGISTRER' : 'ENVOYER LE PROGRAMME'}</button>
  </form>`);
  const entree = f.querySelector('[name=fichier]');
  entree.addEventListener('change', () => {
    entree.parentElement.classList.toggle('choisie', !!entree.files[0]);
    if (entree.files[0]) entree.previousElementSibling.textContent = entree.files[0].name;
  });
  f.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target);
    const fichier = d.get('fichier')?.size ? d.get('fichier') : null;
    const lien = d.get('lien').trim();
    const description = d.get('description').trim();
    if (!fichier && !lien && !description && !p?.chemin) { toast('Ajoute un fichier, un lien ou des consignes.', true); return; }
    if (lien && !lienValide(lien)) { toast('Le lien doit commencer par https://', true); return; }
    if (fichier && fichier.size > 50 * 1024 * 1024) { toast('Fichier trop lourd (50 Mo max).', true); return; }
    await pendant(ev.submitter, fichier ? 'Envoi du fichier…' : 'Enregistrement…', () => api.saveProgramme(p?.id, e.id, {
      titre: d.get('titre').trim(), description: description || null, lien: lien || null
    }, fichier));
    fermerFenetre();
    toast(p ? 'Programme modifié.' : `Programme envoyé à ${e.prenom} !`);
    recharger();
  });
}

async function ficheCompetition(zone, e, recharger) {
  const c = (await api.getCompetition(e.id)) || { poses: [], checklist: [] };
  zone.innerHTML = `<form class="formulaire carte large" id="form-compet">
    <div class="grille-3">
      <label class="deux-colonnes">Nom de la compétition<input name="nom" value="${esc(c.nom || '')}"></label>
      <label>Catégorie<input name="categorie" value="${esc(c.categorie || '')}" placeholder="Wellness, Bikini…"></label>
    </div>
    <div class="grille-3">
      <label>Date<input name="date_compet" type="date" value="${esc(c.date_compet || '')}"></label>
      <label class="deux-colonnes">Ville<input name="ville" value="${esc(c.ville || '')}"></label>
    </div>
    <label>Poses imposées (une par ligne)<textarea name="poses" rows="4">${esc(c.poses.map((p) => p.nom).join('\n'))}</textarea></label>
    <label>Checklist jour J (une tâche par ligne)<textarea name="checklist" rows="4">${esc(c.checklist.map((t) => t.label).join('\n'))}</textarea></label>
    <button class="bouton-principal" type="submit">ENREGISTRER</button>
  </form>`;
  zone.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target);
    const lignes = (k) => d.get(k).split('\n').map((l) => l.trim()).filter(Boolean);
    const dejaFait = new Map(c.checklist.map((t) => [t.label, t.fait]));
    await pendant(ev.submitter, 'Enregistrement…', () => api.saveCompetition(e.id, {
      nom: d.get('nom').trim(), categorie: d.get('categorie').trim(), date_compet: d.get('date_compet') || null,
      ville: d.get('ville').trim(),
      poses: lignes('poses').map((nom) => ({ nom })),
      checklist: lignes('checklist').map((label) => ({ label, fait: dejaFait.get(label) || false }))
    }));
    toast('Compétition enregistrée.');
    recharger();
  });
}

// ───────────── Pages du menu ─────────────
let voirCorrigees = false;
async function videos(racine, profil) {
  // Les vidéos de posing se corrigent dans la page Compétitrices
  const liste = await api.listVideos(voirCorrigees ? { type: 'mouvement' } : { type: 'mouvement', statut: 'a_corriger' });
  racine.innerHTML = page(profil, 'coach/videos', titre('Vidéos à corriger') + `
    <div class="filtres">
      <button class="filtre${voirCorrigees ? '' : ' actif'}" data-voir="non">À corriger</button>
      <button class="filtre${voirCorrigees ? ' actif' : ''}" data-voir="oui">Toutes</button>
    </div>
    <div class="pile">${liste.map((v) => carteCorrection(v, true)).join('') || '<p class="vide">Rien à corriger, bravo !</p>'}</div>`);
  racine.querySelectorAll('[data-voir]').forEach((b) => b.addEventListener('click', () => {
    voirCorrigees = b.dataset.voir === 'oui';
    videos(racine, profil);
  }));
  brancherCorrections(racine, liste, () => videos(racine, profil));
}

async function bilans(racine, profil) {
  const tous = await api.listBilans();
  const precedent = (b) => tous.filter((x) => x.eleve_id === b.eleve_id && x.date < b.date).pop();
  const tries = [...tous].sort((a, b) => (a.lu - b.lu) || b.date.localeCompare(a.date));
  racine.innerHTML = page(profil, 'coach/bilans', titre('Bilans') +
    `<div class="pile">${tries.map((b) => carteBilan(b, precedent(b))).join('') || '<p class="vide">Aucun bilan reçu.</p>'}</div>`);
  brancherLu(racine, () => bilans(racine, profil));
  brancherReponses(racine, tous, () => bilans(racine, profil));
  afficherPhotos(racine);
}

let voirPosingsCorriges = false;
async function competitrices(racine, profil) {
  const eleves = (await api.listEleves()).filter((e) => e.competitrice);
  const [compets, tous] = await Promise.all([
    Promise.all(eleves.map((e) => api.getCompetition(e.id))),
    api.listVideos({ type: 'posing' })
  ]);
  const posings = tous.filter((v) => !v.de_coach && (voirPosingsCorriges || v.statut === 'a_corriger'));
  const envoyees = tous.filter((v) => v.de_coach);
  const cartes = eleves.map((e, i) => {
    const c = compets[i];
    const j = c?.date_compet ? joursAvant(c.date_compet) : null;
    const faits = c?.checklist?.filter((t) => t.fait).length || 0;
    return `<a href="#/coach/eleve/${esc(e.id)}/competition" class="carte carte-compet">
      <div class="ligne-auteur">${initiale(e.prenom)}<div><strong>${esc(e.prenom)}</strong>
        <div class="petit">${esc(c?.nom || 'Compétition à définir')}${c?.categorie ? ` · ${esc(c.categorie)}` : ''}</div>
        <div class="petit">Checklist : ${faits} / ${c?.checklist?.length || 0}</div></div></div>
      ${j !== null ? `<div class="compte-rebours"><div>${j >= 0 ? `J-${j}` : 'Fait'}</div><small>AVANT LA SCÈNE</small></div>` : ''}
    </a>`;
  }).join('');
  racine.innerHTML = page(profil, 'coach/competitrices', titre('Compétitrices',
    `<button class="bouton-principal compact" id="video-coach">${icone('video', 18)}ENVOYER UNE VIDÉO DE POSING</button>`) + `
    <h2 class="sous-titre-page">Posing à corriger</h2>
    <div class="filtres">
      <button class="filtre${voirPosingsCorriges ? '' : ' actif'}" data-voir="non">À corriger</button>
      <button class="filtre${voirPosingsCorriges ? ' actif' : ''}" data-voir="oui">Toutes</button>
    </div>
    <div class="pile">${posings.map((v) => carteCorrection(v, true)).join('') || '<p class="vide">Aucune vidéo de posing à corriger.</p>'}</div>
    <h2 class="sous-titre-page">Tes vidéos de posing envoyées</h2>
    <div class="pile">${envoyees.map((v) => carteVideoCoach(v)).join('') || '<p class="vide">Tu n\'as pas encore envoyé de vidéo. Utilise « Envoyer une vidéo de posing » en haut de la page.</p>'}</div>
    <h2 class="sous-titre-page">Compétitions</h2>
    <div class="pile">${cartes || '<p class="vide">Aucune compétitrice. Coche « Compétitrice » dans la fiche d\'une élève.</p>'}</div>`);
  racine.querySelectorAll('[data-voir]').forEach((b) => b.addEventListener('click', () => {
    voirPosingsCorriges = b.dataset.voir === 'oui';
    competitrices(racine, profil);
  }));
  const recharger = () => competitrices(racine, profil);
  brancherCorrections(racine, [...posings, ...envoyees], recharger);
  brancherVideosCoach(racine, envoyees, recharger);
  racine.querySelector('#video-coach').addEventListener('click', () => formulaireVideoCoach(eleves, recharger));
}

async function plansNutrition(racine, profil) {
  const eleves = elevesCoaching(await api.listEleves());
  const plans = await Promise.all(eleves.map((e) => api.getNutrition(e.id)));
  const lignes = eleves.map((e, i) => {
    const n = plans[i];
    return `<a href="#/coach/eleve/${esc(e.id)}/nutrition" class="tableau-ligne">
      <span class="cellule-nom">${initiale(e.prenom)}<strong>${esc(e.prenom)}</strong></span>
      <span class="gris">${n ? `${nombre(n.kcal, 0)} kcal${n.pdf_chemin ? ' · PDF' : ''}` : 'Pas de plan'}</span>
      <span class="gris">${n ? `P ${nombre(n.proteines, 0)} · G ${nombre(n.glucides, 0)} · L ${nombre(n.lipides, 0)}` : ''}</span>
      <span class="gris">${n?.ajustement_date ? `Ajusté le ${dateCourte(n.ajustement_date)}` : ''}</span>
      <span class="gris" aria-hidden="true">${icone('chevron', 20)}</span>
    </a>`;
  }).join('');
  racine.innerHTML = page(profil, 'coach/nutrition', titre('Plans nutrition') + `
    <section class="carte tableau">
      <div class="tableau-tete"><span>ÉLÈVE</span><span>CALORIES</span><span>MACROS</span><span>AJUSTEMENT</span><span></span></div>
      ${lignes || '<p class="vide">Aucune élève.</p>'}
    </section>`);
}

// Vue d'ensemble des charges de toutes les élèves
async function suiviCharges(racine, profil) {
  const [inscrites, charges] = await Promise.all([api.listEleves(), api.listCharges()]);
  const eleves = elevesCoaching(inscrites);
  const lignes = eleves.map((e) => {
    const siennes = charges.filter((c) => c.eleve_id === e.id);
    const parExo = new Map();
    for (const c of siennes) {
      if (!parExo.has(c.exercice)) parExo.set(c.exercice, []);
      parExo.get(c.exercice).push(c);
    }
    // Records battus ces 7 derniers jours
    let records = 0;
    let meilleure = null;
    for (const [exercice, liste] of parExo) {
      liste.forEach((c, i) => {
        const avant = liste.slice(0, i).map((x) => Number(x.poids));
        if (avant.length && Number(c.poids) > Math.max(...avant) && joursAvant(c.date) >= -7) records += 1;
      });
      const gain = Number(liste[liste.length - 1].poids) - Number(liste[0].poids);
      if (liste.length > 1 && (!meilleure || gain > meilleure.gain)) meilleure = { exercice, gain };
    }
    const derniere = siennes.length ? siennes[siennes.length - 1].date : null;
    return { e, derniere, nbExos: parExo.size, records, meilleure };
  }).sort((a, b) => (b.derniere || '').localeCompare(a.derniere || ''));

  const html = lignes.map(({ e, derniere, nbExos, records, meilleure }) => `
    <a href="#/coach/eleve/${esc(e.id)}/charges" class="tableau-ligne">
      <span class="cellule-nom">${initiale(e.prenom)}<strong>${esc(e.prenom)}</strong>
        ${records ? badge(`${records} RECORD${records > 1 ? 'S' : ''} CETTE SEMAINE`, VERT) : ''}</span>
      <span class="gris">${derniere ? `Dernière séance : ${dateCourte(derniere)}` : 'Aucune charge notée'}</span>
      <span class="gris">${nbExos ? `${nbExos} exercice${nbExos > 1 ? 's' : ''}` : ''}</span>
      <span class="gris">${meilleure && meilleure.gain > 0 ? `${esc(meilleure.exercice)} <strong class="vert">${ecart(meilleure.gain)} kg</strong>` : ''}</span>
      <span class="gris" aria-hidden="true">${icone('chevron', 20)}</span>
    </a>`).join('');

  racine.innerHTML = page(profil, 'coach/charges', titre('Suivi des charges') + `
    <p class="gris">Clique sur une élève pour voir le détail de ses charges exercice par exercice, avec la courbe et l'historique.</p>
    <section class="carte tableau">
      <div class="tableau-tete"><span>ÉLÈVE</span><span>DERNIÈRE SÉANCE</span><span>EXERCICES</span><span>MEILLEURE PROGRESSION</span><span></span></div>
      ${html || '<p class="vide">Aucune élève.</p>'}
    </section>`);
}

// ───────────── Messages ─────────────
function apercu(m) {
  if (!m) return 'Aucun message';
  const qui = m.de_coach ? 'Toi : ' : '';
  return qui + (m.texte ? m.texte : (m.photos?.length ? 'Photo' : 'Message vocal'));
}

async function messages(racine, profil, [eleveId]) {
  if (eleveId) return discussion(racine, profil, eleveId);
  const [inscrites, { derniers, nonLus: aLire }] = await Promise.all([api.listEleves(), api.apercuConversations()]);
  const eleves = elevesCoaching(inscrites);
  const lignes = eleves.map((e) => ({ e, dernier: derniers[e.id], nonLus: aLire[e.id] || 0 })).sort((a, b) => (b.nonLus - a.nonLus) || (b.dernier?.created_at || '').localeCompare(a.dernier?.created_at || ''));

  racine.innerHTML = page(profil, 'coach/messages', titre('Messages') + `
    <section class="carte liste-conversations">
      ${lignes.map(({ e, dernier, nonLus }) => `
        <a href="#/coach/messages/${esc(e.id)}" class="ligne-conversation${nonLus ? ' non-lue' : ''}">
          ${initiale(e.prenom)}
          <span class="ligne-conversation-texte"><strong>${esc(e.prenom)}</strong>
            <span class="petit">${esc(apercu(dernier))}</span></span>
          <span class="ligne-conversation-info">
            ${dernier ? `<small class="petit">${dateCourte(dernier.created_at)}</small>` : ''}
            ${nonLus ? `<span class="compteur">${nonLus}</span>` : ''}
          </span>
        </a>`).join('') || '<p class="vide">Aucune élève inscrite.</p>'}
    </section>`);
}

async function discussion(racine, profil, eleveId) {
  const e = await api.getProfile(eleveId);
  if (!e) { location.hash = '#/coach/messages'; return; }
  racine.innerHTML = page(profil, 'coach/messages', `
    <div class="bureau-tete"><div class="ligne-auteur">
      <a href="#/coach/messages" class="bouton-rond" aria-label="Retour aux messages">${icone('retour', 20)}</a>
      <div><div class="surtitre">MESSAGES</div><h1>${esc(e.prenom)}</h1></div></div>
      <a href="#/coach/eleve/${esc(e.id)}" class="bouton-contour compact">Voir sa fiche</a></div>
    <div class="chat-bureau" id="chat-zone"></div>`);
  await conversation(racine.querySelector('#chat-zone'), {
    eleveId, moiCoach: true, titre: e.prenom,
    sousTitre: esc(e.objectif || ''), avatar: initiale(e.prenom)
  });
}

// ───────────── Vidéothèque ─────────────
async function videotheque(racine, profil) {
  const liste = await api.listBibliotheque();
  racine.innerHTML = page(profil, 'coach/videotheque', titre(esc(NOM_VIDEOTHEQUE),
    `<button class="bouton-principal compact" id="ajouter-video">${icone('plus', 18)}AJOUTER UNE VIDÉO</button>`) + `
    <p class="gris">Ces vidéos d'explication sont visibles par toutes tes élèves (onglet Mouvement). Quand tu en ajoutes une,
      elles voient un badge « Nouveau » et une notification dans l'app.</p>
    <div class="grille-biblio bureau-biblio">${liste.map((v) => `
      <article class="carte-biblio">
        <button class="carte-biblio-media" data-voir="${esc(v.id)}" aria-label="Voir ${esc(v.titre)}">${vignette(v)}</button>
        <span class="carte-biblio-texte">
          <strong>${esc(v.titre)}</strong>
          <span class="petit">${esc(v.categorie)} · ajoutée le ${dateCourte(v.created_at)}</span>
          <span class="actions-biblio">
            <button class="bouton-contour compact" data-modifier="${esc(v.id)}">Modifier</button>
            <button class="bouton-icone" data-supprimer="${esc(v.id)}" aria-label="Supprimer ${esc(v.titre)}">${icone('poubelle', 18)}</button>
          </span>
        </span>
      </article>`).join('') || '<p class="vide">Aucune vidéo pour le moment. Ajoute ta première explication !</p>'}
    </div>`);

  const recharger = () => videotheque(racine, profil);
  racine.querySelector('#ajouter-video').addEventListener('click', () => formulaireBiblio(null, recharger));
  racine.querySelectorAll('[data-voir]').forEach((b) => b.addEventListener('click', () => ouvrirVideo(liste.find((v) => v.id === b.dataset.voir))));
  racine.querySelectorAll('[data-modifier]').forEach((b) => b.addEventListener('click', () => formulaireBiblio(liste.find((v) => v.id === b.dataset.modifier), recharger)));
  racine.querySelectorAll('[data-supprimer]').forEach((b) => b.addEventListener('click', async () => {
    const v = liste.find((x) => x.id === b.dataset.supprimer);
    if (!confirm(`Supprimer « ${v.titre} » ? Tes élèves ne la verront plus.`)) return;
    await pendant(b, '…', () => api.deleteBibliotheque(v.id));
    toast('Vidéo supprimée.');
    recharger();
  }));
  chargerMiniatures(racine);
}

function formulaireBiblio(v, recharger) {
  const f = fenetre(v ? 'Modifier la vidéo' : 'Ajouter une vidéo', `<form class="formulaire">
    <label>Titre<input name="titre" required value="${esc(v?.titre || '')}" placeholder="Ex. : Hip thrust, placement du bassin"></label>
    <label>Catégorie<select name="categorie">${CATEGORIES.map((c) => `<option${c === (v?.categorie || 'Fessiers') ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <label>Explication (facultatif)<textarea name="description" rows="3" placeholder="Les points clés à retenir">${esc(v?.description || '')}</textarea></label>
    <div class="surtitre-carte">LA VIDÉO</div>
    <label class="choix-video">${icone('video', 18, 'var(--accent)')}<span>${v?.chemin ? 'Remplacer la vidéo envoyée' : 'Choisir une vidéo sur mon appareil (50 Mo max)'}</span>
      <input type="file" name="fichier" accept="video/*"></label>
    <label>Ou un lien YouTube / Vimeo<input name="lien" type="url" inputmode="url" value="${esc(v?.lien || '')}" placeholder="https://youtu.be/…"></label>
    <p class="petit">Astuce : pour une vidéo longue (plus de 50 Mo), mets-la sur YouTube en « Non répertoriée » et colle le lien ici.</p>
    <button class="bouton-principal" type="submit">${v ? 'ENREGISTRER' : 'PUBLIER LA VIDÉO'}</button>
  </form>`);
  const entree = f.querySelector('[name=fichier]');
  entree.addEventListener('change', () => {
    entree.parentElement.classList.toggle('choisie', !!entree.files[0]);
    if (entree.files[0]) entree.previousElementSibling.textContent = entree.files[0].name;
  });
  f.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const fichier = d.get('fichier')?.size ? d.get('fichier') : null;
    const lien = d.get('lien').trim();
    if (!fichier && !lien && !v?.chemin) { toast('Choisis une vidéo ou colle un lien.', true); return; }
    if (lien && !lienValide(lien)) { toast('Le lien doit commencer par https://', true); return; }
    await pendant(e.submitter, fichier ? 'Envoi de la vidéo…' : 'Enregistrement…', async () => api.saveBibliotheque(v?.id, {
      titre: d.get('titre').trim(), categorie: d.get('categorie'), description: d.get('description').trim(), lien: lien || null
    }, await videoPrete(fichier, e.submitter)));
    fermerFenetre();
    toast(v ? 'Vidéo modifiée.' : 'Vidéo publiée ! Tes élèves vont la voir apparaître.');
    recharger();
  });
}

export const ecransCoach = { tableau, abonnees, webhooks, programmes: programmesApp, nutritionApp: reglagesNutrition, bilansApp, fiche, videos, bilans, competitrices, plansNutrition, suiviCharges, messages, videotheque };
