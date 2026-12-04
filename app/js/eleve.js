// ESPACE ÉLÈVE — les 5 onglets de la maquette + le formulaire de bilan.
import { api, MODE } from './data.js';
import { NOM_COACH, NOM_VIDEOTHEQUE } from './config.js';
import {
  esc, icone, VERSION_APP, dateCourte, dateAvecJour, joursAvant, prochainWeekendBilan, texteWeekendBilan, departBilans, nombre, ecart, badge,
  toast, fenetre, fermerFenetre, pendant, courbe, semaineCoaching, finCoaching
} from './ui.js';
import { conversation } from './chat.js';
import { curseursHtml, brancherCurseurs, lireCurseurs, etatHtml } from './etat.js';
import { carteRappels } from './rappels.js';
import { videoPrete } from './compression.js';
import { grillePhotos, chargerPhotos, preparerPhotos, suivreChoixPhotos } from './photos.js';
import { retourBilanHtml, brancherRetours, retourEstNouveau, marquerRetoursVus, vocalRetour } from './bilans.js';
import { carteProgramme, brancherFichiers, estNouveau, nouveauxProgrammes, marquerTrainingVu } from './programmes.js';
import { CATEGORIES, nouveautes, estNouvelle, vignette, chargerMiniatures, ouvrirVideo, lecteurLien } from './videotheque.js';
import { estApp, aAcces, compteValide, accesOuvert, intervalleBilan, formuleDe } from './formules.js';
import { ecransApp, compte, offres, ecranAttente, ecranFerme } from './espace-app.js';
import { questionnaire } from './programme-app.js';

const VERT = '#7FE0B8';
const ORANGE = '#FFB86B';

const ONGLETS = [
  { route: 'accueil', libelle: 'Accueil', icone: 'accueil' },
  { route: 'plan', lien: 'training', libelle: 'Plan personnalisé', icone: 'doc', deuxLignes: true },
  { route: 'mouvement', lien: 'videotheque', libelle: 'Mouvement', icone: 'video' },
  { route: 'posing', libelle: 'Posing', icone: 'etoile', competitrice: true },
  { route: 'progres', libelle: 'Progrès', icone: 'progres' },
  { route: 'chat', libelle: 'Chat', icone: 'chat' }
];
// Formule « app » : pas de plan personnalisé, de bilans, de chat ni de corrections (encart à la place)
const ONGLETS_APP = [
  { route: 'accueil', libelle: 'Accueil', icone: 'accueil' },
  { route: 'programme', libelle: 'Programme', icone: 'haltere' },
  { route: 'nutrition', libelle: 'Nutrition', icone: 'nutrition' },
  { route: 'mouvement', lien: 'videotheque', libelle: 'Vidéos', icone: 'video' },
  { route: 'progres', libelle: 'Progrès', icone: 'progres' },
  { route: 'compte', libelle: 'Compte', icone: 'compte' }
];

function navigation(profil, actif) {
  const liens = (estApp(profil) ? ONGLETS_APP : ONGLETS)
    .filter((o) => !o.competitrice || profil.competitrice)
    .map((o) => {
      const on = o.route === actif;
      return `<a href="#/${o.lien || o.route}" data-onglet="${o.route}" class="onglet${on ? ' actif' : ''}"${on ? ' aria-current="page"' : ''}>
        ${icone(o.icone)}<span${o.deuxLignes ? ' class="deux-lignes"' : ''}>${o.libelle}</span><i></i></a>`;
    }).join('');
  return `<nav class="barre-onglets" aria-label="Navigation principale">${liens}</nav>`;
}

export function entete(surtitre, titre) {
  return `<header class="entete">
    <div><div class="surtitre">${esc(surtitre)}</div><h1>${esc(titre)}</h1></div>
    <img src="img/coach.jpg" alt="Coach ${esc(NOM_COACH)}" class="avatar-coach">
  </header>`;
}

export function page(profil, actif, contenu) {
  return `<div class="mobile">
    <main class="mobile-contenu">${contenu}</main>
    ${navigation(profil, actif)}
  </div>`;
}

// ───────────── Accueil ─────────────
async function accueil(racine, profil) {
  const videos = await api.listVideos({ eleveId: profil.id });
  const recentes = videos.filter((v) => v.statut === 'corrige' && joursAvant(v.corrige_le || v.created_at) >= -7);
  const nouvelles = await nouveautes(profil);
  const programmes = await api.listProgrammes(profil.id);
  const programme = programmes[0];
  const programmesNouveaux = programmes.filter((p) => estNouveau(p, profil.id));
  const mesBilans = await api.listBilans(profil.id);
  const retoursNouveaux = mesBilans.filter((b) => retourEstNouveau(b, profil.id));
  const departBilan = departBilans(profil, mesBilans);
  const semaine = semaineCoaching(profil);
  const pct = Math.min(100, Math.round((semaine / Math.max(1, profil.semaines_total)) * 100));
  // Fin du coaching (date d'entrée + durée renseignées par la coach) : message de fin, rappel les 7 derniers jours
  const fin = finCoaching(profil);
  const duree = { 13: '3 mois', 26: '6 mois', 52: '12 mois' }[Number(profil.semaines_total)] || `${profil.semaines_total} semaines`;
  const coachingTermine = fin && fin.jours <= 0;

  racine.innerHTML = page(profil, 'accueil', `
    <img src="img/banniere.jpg" alt="Booty Flow Coaching" class="banniere">
    <div class="ligne-entre">
      <div class="bonjour">Bonjour ${esc(profil.prenom)}</div>
      <button class="bouton-rond" id="cloche" aria-label="Notifications">${icone('cloche', 20)}
        ${recentes.length || nouvelles.length || programmesNouveaux.length || retoursNouveaux.length ? '<span class="pastille"></span>' : ''}</button>
    </div>
    ${retoursNouveaux.length ? `<a href="#/progres" class="carte carte-training nouveau">
      <span class="icone-training">${icone('chat', 24, 'var(--accent)')}</span>
      <span class="carte-nouveaute-texte"><span class="surtitre-carte">NOUVEAU · RETOUR DE TA COACH</span>
        <strong>Ta coach a répondu à ton bilan du ${dateCourte(retoursNouveaux[retoursNouveaux.length - 1].date)}</strong>
        <span class="petit">Voir son retour</span></span>
      ${icone('chevron', 18, 'var(--doux)')}</a>` : ''}
    ${programme ? `<a href="#/training" class="carte carte-training${programmesNouveaux.length ? ' nouveau' : ''}">
      <span class="icone-training">${icone('doc', 24, 'var(--accent)')}</span>
      <span class="carte-nouveaute-texte"><span class="surtitre-carte">${programmesNouveaux.length ? 'NOUVEAU · ' : ''}MON TRAINING</span>
        <strong>${esc(programme.titre)}</strong>
        <span class="petit">Voir mon programme</span></span>
      ${icone('chevron', 18, 'var(--doux)')}</a>` : ''}
    ${nouvelles.length ? `<a href="#/videotheque" class="carte carte-nouveaute">
      ${vignette(nouvelles[0])}
      <span class="carte-nouveaute-texte"><span class="surtitre-carte">NOUVEAU · ${esc(NOM_VIDEOTHEQUE.toUpperCase())}</span>
        <strong>${esc(nouvelles[0].titre)}</strong>
        <span class="petit">${nouvelles.length > 1 ? `+ ${nouvelles.length - 1} autre${nouvelles.length > 2 ? 's' : ''} vidéo${nouvelles.length > 2 ? 's' : ''}` : 'Ta coach a ajouté une vidéo'}</span></span>
      ${icone('chevron', 18, 'var(--doux)')}</a>` : ''}
    ${coachingTermine ? `<section class="carte coaching-termine">
      <div class="surtitre-carte">FIN DE TON COACHING</div>
      <div class="titre-carte">Ton coaching de ${duree} est terminé 🎉</div>
      <p class="petit">Bravo pour tout le travail accompli ! Écris-moi pour qu'on parle de la suite.</p>
      <a href="#/chat" class="bouton-principal compact">${icone('chat', 16)}ÉCRIRE À MA COACH</a>
    </section>` : ''}
    <section class="carte">
      <div class="surtitre-carte">TON OBJECTIF</div>
      <div class="titre-carte">${esc(profil.objectif || 'Ta coach définit ton objectif')}</div>
      <div class="ligne-entre petit"><span>Semaine ${semaine} sur ${profil.semaines_total}</span><strong class="lilas">${pct} %</strong></div>
      <div class="jauge"><div style="width:${pct}%"></div></div>
      ${fin && !coachingTermine && fin.jours <= 7 ? `<p class="petit lilas">Plus que ${fin.jours} jour${fin.jours > 1 ? 's' : ''} de coaching : on finit en beauté !</p>` : ''}
    </section>
    <div class="grille-2">
      <a href="#/bilan" class="carte carte-mini">${icone('horloge', 22, 'var(--accent)')}
        <div><div class="petit">Prochain bilan</div><strong>${texteWeekendBilan(prochainWeekendBilan(departBilan, mesBilans, intervalleBilan(profil)))}</strong></div></a>
      <a href="#/mouvement" class="carte carte-mini">${icone('video', 22, 'var(--accent)')}
        <div><div class="petit">Vidéos corrigées</div><strong>${recentes.length ? `${recentes.length} nouvelle${recentes.length > 1 ? 's' : ''}` : 'À jour'}</strong></div></a>
    </div>
    <div id="zone-rappels"></div>
    <section class="carte">
      <div class="ligne-auteur"><img src="img/coach.jpg" alt="" class="avatar-petit">
        <div><strong>Coach ${esc(NOM_COACH)}</strong><div class="petit">Message du jour</div></div></div>
      <p class="texte">${profil.message_coach ? esc(profil.message_coach) : 'Pas de nouveau message pour le moment.'}</p>
      <a href="#/chat" class="lien-chat">${icone('chat', 16)}Écrire à ma coach</a>
    </section>
    <a href="#/bilan" class="bouton-principal">${icone('check', 18, 'currentColor')}FAIRE MON BILAN</a>
    <div class="pied-accueil">
      <a href="#/compte" class="lien">Mon compte</a>
      <button class="lien" id="installer" hidden>Installer l'app sur mon téléphone</button>
      <button class="lien" id="deconnexion">Se déconnecter</button>
      <p class="version">Version ${VERSION_APP}</p>
    </div>
  `);

  chargerMiniatures(racine);
  racine.querySelector('#cloche').addEventListener('click', () => {
    const notifs = [
      ...retoursNouveaux.map((b) => ({ date: b.retour_le, html: `<a class="notif" href="#/progres" data-fermer><strong>Ta coach a répondu à ton bilan du ${dateCourte(b.date)}</strong>
          <span class="petit">Retour reçu le ${dateCourte(b.retour_le)}</span></a>` })),
      ...programmesNouveaux.map((p) => ({ date: p.created_at, html: `<a class="notif" href="#/training" data-fermer><strong>Nouveau programme : ${esc(p.titre)}</strong>
          <span class="petit">Training · ajouté le ${dateCourte(p.created_at)}</span></a>` })),
      ...nouvelles.map((v) => ({ date: v.created_at, html: `<a class="notif" href="#/videotheque" data-fermer><strong>Nouvelle vidéo : ${esc(v.titre)}</strong>
          <span class="petit">${esc(NOM_VIDEOTHEQUE)} · ajoutée le ${dateCourte(v.created_at)}</span></a>` })),
      ...recentes.map((v) => ({ date: v.corrige_le || v.created_at, html: `<a class="notif" href="#/mouvement" data-fermer><strong>${esc(v.exercice)}</strong>
          <span class="petit">Correction reçue le ${dateCourte(v.corrige_le || v.created_at)}</span></a>` }))
    ].sort((a, b) => b.date.localeCompare(a.date));
    fenetre('Notifications', notifs.map((n) => n.html).join('') || '<p class="vide">Aucune nouvelle notification.</p>');
  });
  carteRappels(racine.querySelector('#zone-rappels'), profil);
}

// ───────────── Nutrition ─────────────
async function nutrition(racine, profil) {
  const n = await api.getNutrition(profil.id);
  const macro = (val, nom) => `<div class="macro"><div class="macro-val">${nombre(val, 0)}<small>g</small></div><div class="petit">${nom}</div></div>`;
  const repas = (n?.repas || []).map((r) => `
    <div class="repas"><div class="repas-heure">${esc(r.heure)}</div>
      <div><strong>${esc(r.nom)}</strong><div class="petit">${esc(r.details)}</div></div></div>`).join('');

  racine.innerHTML = page(profil, 'plan', entete('MON PLAN PERSONNALISÉ', 'Nutrition') + segmentsPlan('nutrition') + (n ? `
    <section class="carte">
      <div class="ligne-entre"><div class="surtitre-carte">OBJECTIF DU JOUR</div>${n.type_jour ? badge(n.type_jour.toUpperCase()) : ''}</div>
      <div class="gros-chiffre">${nombre(n.kcal, 0)} <small>kcal</small></div>
      <div class="grille-3">${macro(n.proteines, 'Protéines')}${macro(n.glucides, 'Glucides')}${macro(n.lipides, 'Lipides')}</div>
    </section>
    <section class="carte">
      <div class="surtitre-carte">MES REPAS</div>
      <div class="liste-repas">${repas || '<p class="vide">Ta coach n\'a pas encore détaillé tes repas.</p>'}</div>
    </section>
    ${n.ajustement ? `<section class="carte carte-ligne">${icone('doc', 22, 'var(--accent)')}
      <div><strong>Dernier ajustement · ${dateCourte(n.ajustement_date)}</strong><div class="petit">${esc(n.ajustement)}</div></div></section>` : ''}
    ${n.pdf_chemin ? `<a class="bouton-contour" data-ouvrir="${esc(n.pdf_chemin)}" target="_blank" rel="noopener" aria-disabled="true">${icone('doc', 18)}Mon plan complet (PDF)</a>` : ''}
  ` : `<section class="carte"><p class="vide">Ta coach prépare ton plan nutrition. Il apparaîtra ici dès qu'il sera prêt.</p></section>`));

  brancherFichiers(racine);
}

// ───────────── Training (programme d'entraînement) ─────────────
function segmentsPlan(actif) {
  const lien = (route, texte) => `<a href="#/${route}" class="segment${route === actif ? ' actif' : ''}"${route === actif ? ' aria-current="page"' : ''}>${texte}</a>`;
  return `<nav class="segments" aria-label="Mon plan personnalisé">${lien('training', 'Training')}${lien('nutrition', 'Nutrition')}</nav>`;
}

async function training(racine, profil) {
  const programmes = await api.listProgrammes(profil.id);
  const [enCours, ...anciens] = programmes;
  racine.innerHTML = page(profil, 'plan', entete('MON PLAN PERSONNALISÉ', 'Training') + segmentsPlan('training') + (enCours ? `
    ${carteProgramme(enCours, { enCours: true, nouveau: estNouveau(enCours, profil.id) })}
    ${anciens.length ? `<details class="anciens-programmes">
      <summary>Programmes précédents (${anciens.length})</summary>
      <div class="pile">${anciens.map((p) => carteProgramme(p, { nouveau: estNouveau(p, profil.id) })).join('')}</div>
    </details>` : ''}
  ` : `<section class="carte"><p class="vide">Ta coach prépare ton programme d'entraînement. Il apparaîtra ici dès qu'il sera prêt.</p></section>`));
  brancherFichiers(racine);
  if (programmes.some((p) => estNouveau(p, profil.id))) {
    marquerTrainingVu(profil.id);
    document.dispatchEvent(new CustomEvent('messages-lus'));
  }
}

// ───────────── Vidéos (partagé Mouvement / Posing) ─────────────
// Vidéos de posing envoyées par la coach : pastille sur l'onglet Posing tant qu'elles n'ont pas été vues (par appareil)
const cleVideosCoach = (uid) => `bootyflow-videos-coach-vu-${uid}`;
function videosCoachVuesLe(uid) {
  try { return localStorage.getItem(cleVideosCoach(uid)); } catch (e) { return null; }
}
export async function nouvellesVideosCoach(uid) {
  const vu = videosCoachVuesLe(uid);
  return (await api.listVideos({ eleveId: uid, type: 'posing' }))
    .filter((v) => v.de_coach && (!vu || new Date(v.created_at) > new Date(vu)));
}

function carteVideoDeCoach(v, nouvelle) {
  const parLien = !v.chemin && v.retour_lien;
  const tete = `<div class="ligne-entre"><strong>${esc(v.exercice)}</strong>${nouvelle ? '<span class="badge-nouveau">NOUVEAU</span>' : badge('De ta coach')}</div>
      <div class="petit">Reçue le ${dateCourte(v.created_at)}</div>
      ${v.retour ? `<p class="texte-video">« ${esc(v.retour)} »</p>` : ''}`;
  // Vidéo partagée par lien YouTube : le lecteur s'affiche directement dans la carte
  if (parLien) return `<article class="carte-video carte-video-lien"><div class="carte-video-texte">${tete}${lecteurLien(v.retour_lien, v.exercice)}</div></article>`;
  return `<article class="carte-video">
    <button class="vignette" data-video="${esc(v.id)}" aria-label="Voir la vidéo ${esc(v.exercice)}">${icone('lecture', 20, '#E3C8FF', true)}</button>
    <div class="carte-video-texte">${tete}</div></article>`;
}

function carteVideo(v) {
  const corrige = v.statut === 'corrige';
  return `<article class="carte-video">
    ${v.chemin || !v.photos?.length
    ? `<button class="vignette" data-video="${esc(v.id)}" aria-label="Voir la vidéo ${esc(v.exercice)}">${icone('lecture', 20, '#E3C8FF', true)}</button>`
    : `<span class="vignette" aria-hidden="true">${icone('photo', 20, '#E3C8FF')}</span>`}
    <div class="carte-video-texte">
      <div class="ligne-entre"><strong>${esc(v.exercice)}</strong>${corrige ? badge('Corrigé', VERT) : badge('À corriger', ORANGE)}</div>
      <div class="petit">Envoyée le ${dateCourte(v.created_at)}</div>
      ${grillePhotos(v.photos)}
      ${corrige && v.retour ? `<p class="texte-video">« ${esc(v.retour)} »</p>` : ''}
      ${corrige ? vocalRetour(v.retour_audio, v.retour_audio_duree) : ''}
      ${corrige && v.retour_photos?.length ? `<div class="petit">Photos de ta coach</div>${grillePhotos(v.retour_photos)}` : ''}
      ${!corrige ? '<p class="texte-video">En attente du retour de ta coach.</p>' : ''}
      ${v.retour_chemin ? `<button class="bouton-contour compact" data-correction="${esc(v.id)}">${icone('lecture', 16)}Voir la correction vidéo</button>` : ''}
      ${corrige && v.retour_lien ? `<div class="petit">Vidéo de correction de ta coach</div>${lecteurLien(v.retour_lien, `Correction · ${v.exercice}`)}` : ''}
    </div></article>`;
}

function brancherLecture(racine, videos) {
  brancherRetours(racine);
  chargerPhotos(racine);
  racine.querySelectorAll('[data-correction]').forEach((b) => b.addEventListener('click', async () => {
    const v = videos.find((x) => x.id === b.dataset.correction);
    const url = await api.mediaUrl(v.retour_chemin);
    fenetre(`Correction · ${v.exercice}`, url
      ? `<video src="${esc(url)}" controls playsinline class="lecteur"></video>`
      : '<p class="vide">Vidéo indisponible.</p>');
  }));
  racine.querySelectorAll('[data-video]').forEach((b) => b.addEventListener('click', async () => {
    const v = videos.find((x) => x.id === b.dataset.video);
    const url = await api.mediaUrl(v.chemin);
    fenetre(v.exercice, url
      ? `<video src="${esc(url)}" controls playsinline class="lecteur"></video>`
      : `<p class="vide">${MODE === 'demo' ? 'Les vidéos d\'exemple de la démo n\'ont pas de fichier.' : 'Vidéo indisponible.'}</p>`);
  }));
}

function formulaireVideo(profil, type, titre, apres) {
  const f = fenetre(titre, `<form class="formulaire" id="form-video">
      <label>Exercice ou pose<input name="exercice" required placeholder="${type === 'posing' ? 'Ex. : Pose 3 · Dos' : 'Ex. : Hip thrust'}"></label>
      <label>Ta vidéo<input name="fichier" type="file" accept="video/*"></label>
      <label class="choix-video">${icone('photo', 18, 'var(--accent)')}<span>Ajouter des photos (facultatif)</span>
        <input type="file" name="photos" accept="image/*" multiple></label>
      <p class="petit">Astuce : filme-toi de profil, en entier, avec une bonne lumière. Ta vidéo est allégée automatiquement avant l'envoi pour que ta coach la voie sans attendre. Tu peux aussi envoyer seulement des photos.</p>
      <button class="bouton-principal" type="submit">${icone('envoi', 18)}ENVOYER</button>
    </form>`);
  suivreChoixPhotos(f.querySelector('[name=photos]'), 'Ajouter des photos (facultatif)');
  f.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const donnees = new FormData(e.target);
    const fichier = donnees.get('fichier')?.size ? donnees.get('fichier') : null;
    const choisies = e.target.querySelector('[name=photos]').files;
    if (!fichier && !choisies.length) {
      toast('Ajoute ta vidéo ou au moins une photo.', true);
      return;
    }
    await pendant(e.submitter, 'Envoi en cours…', async () =>
      api.addVideo({ eleveId: profil.id, type, exercice: donnees.get('exercice').trim(),
        file: await videoPrete(fichier, e.submitter, 'Vidéo trop lourde, même allégée (50 Mo max). Coupe-la pour ne garder que le mouvement.'),
        photos: await preparerPhotos(choisies) }));
    fermerFenetre();
    toast('Vidéo envoyée à ta coach !');
    apres();
  });
}

let filtreVideos = 'toutes';
async function mouvement(racine, profil) {
  const videos = await api.listVideos({ eleveId: profil.id, type: 'mouvement' });
  const aCorriger = videos.filter((v) => v.statut === 'a_corriger').length;
  const visibles = videos.filter((v) => filtreVideos === 'toutes' || v.statut === filtreVideos);
  const filtre = (cle, texte) => `<button class="filtre${filtreVideos === cle ? ' actif' : ''}" data-filtre="${cle}">${texte}</button>`;

  racine.innerHTML = page(profil, 'mouvement', entete('MOUVEMENT', 'Mes corrections') + segments('mouvement') + `
    <button class="zone-envoi" id="envoyer">${icone('envoi', 26, 'var(--accent)')}Envoyer une vidéo d'exercice</button>
    <div class="filtres">${filtre('toutes', 'Toutes')}${filtre('a_corriger', `À corriger · ${aCorriger}`)}${filtre('corrige', `Corrigées · ${videos.length - aCorriger}`)}</div>
    <div class="pile">${visibles.map(carteVideo).join('') || '<p class="vide">Aucune vidéo pour le moment.</p>'}</div>
  `);
  racine.querySelectorAll('[data-filtre]').forEach((b) => b.addEventListener('click', () => {
    filtreVideos = b.dataset.filtre;
    mouvement(racine, profil);
  }));
  racine.querySelector('#envoyer').addEventListener('click', () =>
    formulaireVideo(profil, 'mouvement', 'Envoyer une vidéo', () => mouvement(racine, profil)));
  brancherLecture(racine, videos);
}

// ───────────── Vidéothèque (vidéos d'explication de la coach) ─────────────
function segments(actif) {
  const lien = (route, texte) => `<a href="#/${route}" class="segment${route === actif ? ' actif' : ''}"${route === actif ? ' aria-current="page"' : ''}>${texte}</a>`;
  return `<nav class="segments" aria-label="Mouvement">${lien('videotheque', esc(NOM_VIDEOTHEQUE))}${lien('mouvement', 'Mes corrections')}</nav>`;
}

let categorieBiblio = 'Toutes';
async function videotheque(racine, profil) {
  const liste = await api.listBibliotheque();
  const categories = ['Toutes', ...CATEGORIES.filter((c) => liste.some((v) => v.categorie === c))];
  if (!categories.includes(categorieBiblio)) categorieBiblio = 'Toutes';
  const visibles = liste.filter((v) => categorieBiblio === 'Toutes' || v.categorie === categorieBiblio);

  racine.innerHTML = page(profil, 'mouvement', entete('MOUVEMENT', NOM_VIDEOTHEQUE) + segments('videotheque') + `
    <p class="petit">Les explications de ta coach pour bien exécuter chaque mouvement.</p>
    ${categories.length > 2 ? `<div class="filtres defile-filtres">${categories.map((c) =>
      `<button class="filtre${c === categorieBiblio ? ' actif' : ''}" data-categorie="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
    <div class="grille-biblio">${visibles.map((v) => `
      <button class="carte-biblio" data-biblio="${esc(v.id)}">
        ${vignette(v)}
        <span class="carte-biblio-texte">
          ${estNouvelle(v, profil) ? '<span class="badge-nouveau">NOUVEAU</span>' : ''}
          <strong>${esc(v.titre)}</strong>
          <span class="petit">${esc(v.categorie)}</span>
        </span>
      </button>`).join('') || `<p class="vide">Ta coach n'a pas encore ajouté de vidéo. Tu seras prévenue dès qu'il y en aura une.</p>`}
    </div>`);

  racine.querySelectorAll('[data-categorie]').forEach((b) => b.addEventListener('click', () => {
    categorieBiblio = b.dataset.categorie;
    videotheque(racine, profil);
  }));
  racine.querySelectorAll('[data-biblio]').forEach((b) => b.addEventListener('click', () =>
    ouvrirVideo(liste.find((v) => v.id === b.dataset.biblio))));
  chargerMiniatures(racine);

  // Ouverture de la vidéothèque : les nouveautés sont vues (le badge « Nouveau » reste affiché jusqu'à la prochaine visite)
  if (liste.some((v) => estNouvelle(v, profil))) {
    try {
      await api.markBibliothequeVue();
      profil.biblio_vue_le = new Date().toISOString();
      document.dispatchEvent(new CustomEvent('messages-lus'));
    } catch (e) { /* on réessaiera à la prochaine visite */ }
  }
}

// ───────────── Posing (compétitrices) ─────────────
async function posing(racine, profil) {
  if (!profil.competitrice) { location.hash = '#/accueil'; return; }
  const [c, videos] = await Promise.all([api.getCompetition(profil.id), api.listVideos({ eleveId: profil.id, type: 'posing' })]);
  const j = c?.date_compet ? joursAvant(c.date_compet) : null;
  const vu = videosCoachVuesLe(profil.id);
  const deCoach = videos.filter((v) => v.de_coach);
  const miennes = videos.filter((v) => !v.de_coach);

  racine.innerHTML = page(profil, 'posing', entete('ESPACE COMPÉTITRICE', 'Posing') + `
    <section class="carte carte-compet">
      <div><strong class="titre-carte">${esc(c?.nom || 'Compétition à définir')}</strong>
        <div class="petit">${c?.categorie ? `Catégorie ${esc(c.categorie)}` : ''}</div>
        <div class="petit">${c?.date_compet ? `${dateCourte(c.date_compet)}${c.ville ? ` · ${esc(c.ville)}` : ''}` : ''}</div></div>
      ${j !== null ? `<div class="compte-rebours"><div>${j >= 0 ? `J-${j}` : 'Fait'}</div><small>AVANT LA SCÈNE</small></div>` : ''}
    </section>
    ${c?.poses?.length ? `<div class="surtitre-carte">POSES IMPOSÉES</div>
      <div class="defile">${c.poses.map((p, i) => `<div class="pose">${icone('etoile', 22, 'var(--accent)')}<small>POSE ${i + 1}</small><strong>${esc(p.nom)}</strong></div>`).join('')}</div>` : ''}
    ${c?.checklist?.length ? `<section class="carte"><div class="surtitre-carte">PRÉPA JOUR J</div>
      ${c.checklist.map((t, i) => `<label class="case"><input type="checkbox" data-tache="${i}" ${t.fait ? 'checked' : ''}><span>${esc(t.label)}</span></label>`).join('')}</section>` : ''}
    ${deCoach.length ? `<div class="surtitre-carte">VIDÉOS DE TA COACH</div>
      <div class="pile">${deCoach.map((v) => carteVideoDeCoach(v, !vu || new Date(v.created_at) > new Date(vu))).join('')}</div>` : ''}
    <button class="bouton-principal" id="envoyer">${icone('video', 18)}ENVOYER MON POSING</button>
    ${miennes.length ? `<div class="surtitre-carte">MES POSINGS</div>` : ''}
    <div class="pile">${miennes.map(carteVideo).join('')}</div>
  `);

  racine.querySelectorAll('[data-tache]').forEach((caseACocher) => caseACocher.addEventListener('change', async () => {
    c.checklist[caseACocher.dataset.tache].fait = caseACocher.checked;
    try { await api.saveChecklist(profil.id, c.checklist); } catch (e) { toast(e.message, true); }
  }));
  racine.querySelector('#envoyer').addEventListener('click', () =>
    formulaireVideo(profil, 'posing', 'Envoyer mon posing', () => posing(racine, profil)));
  brancherLecture(racine, videos);
  // Les vidéos de la coach sont vues : le badge « Nouveau » reste jusqu'à la prochaine visite
  if (deCoach.length) {
    try { localStorage.setItem(cleVideosCoach(profil.id), new Date().toISOString()); } catch (e) { /* stockage indisponible */ }
    document.dispatchEvent(new CustomEvent('messages-lus'));
  }
}

// ───────────── Progression ─────────────
async function progres(racine, profil) {
  const bilans = await api.listBilans(profil.id);
  const premier = bilans[0], dernier = bilans[bilans.length - 1];
  const mesure = (cle, nom) => `<div class="carte mesure"><div class="petit">${nom}</div>
    <strong>${nombre(dernier?.[cle])} cm</strong>
    <small class="lilas">${premier && dernier && premier !== dernier ? `${ecart(dernier[cle] - premier[cle])} cm` : ''}</small></div>`;
  const semaines = premier ? Math.max(1, Math.round(-joursAvant(premier.date) / 7)) : 0;

  racine.innerHTML = page(profil, 'progres', entete('MES RÉSULTATS', 'Progression') + (bilans.length ? `
    <section class="carte">
      <div class="ligne-entre"><div class="surtitre-carte">POIDS · ${semaines} SEMAINE${semaines > 1 ? 'S' : ''}</div>
        ${bilans.length > 1 ? badge(`${ecart(dernier.poids - premier.poids)} kg`) : ''}</div>
      ${courbe(bilans.map((b) => ({ valeur: b.poids })))}
    </section>
    <div class="grille-3">${mesure('taille', 'Taille')}${mesure('hanches', 'Hanches')}${mesure('cuisse', 'Cuisse')}</div>
    <section class="carte">
      <div class="surtitre-carte">MES BILANS</div>
      <div class="liste-bilans">${bilans.map((b, i) => ({ b, avant: bilans[i - 1] })).reverse().map(({ b, avant }, i) => `
        <details class="bilan-eleve"${i === 0 || retourEstNouveau(b, profil.id) ? ' open' : ''}>
          <summary><strong>Bilan du ${dateCourte(b.date)}</strong>
            <span class="petit">${b.poids != null ? `${nombre(b.poids)} kg${avant?.poids != null ? ` (${ecart(b.poids - avant.poids)} kg)` : ''}` : ''}</span>
            ${b.retour_le ? `<span class="badge-nouveau${retourEstNouveau(b, profil.id) ? '' : ' discret'}">${retourEstNouveau(b, profil.id) ? 'NOUVEAU RETOUR' : 'RETOUR'}</span>` : ''}</summary>
          ${etatHtml(b, avant)}
          ${retourBilanHtml(b) || '<p class="petit">En attente du retour de ta coach.</p>'}
        </details>`).join('')}</div>
    </section>
    <div id="charges"></div>
    <section class="carte">
      <div class="ligne-entre"><div class="surtitre-carte">AVANT / APRÈS</div><span class="petit">Face</span></div>
      <div class="grille-2" id="photos">
        <figure class="photo"><div class="photo-cadre" data-chemin="${esc(premier.photo_face || '')}">Photo</div><figcaption>${dateCourte(premier.date)}</figcaption></figure>
        <figure class="photo"><div class="photo-cadre" data-chemin="${esc(dernier.photo_face || '')}">Photo</div><figcaption>${dateCourte(dernier.date)}</figcaption></figure>
      </div>
    </section>
  ` : `<section class="carte"><p class="vide">Fais ton premier bilan pour voir ta progression ici.</p></section>
    <div id="charges"></div>`) + `
    <a href="#/bilan" class="bouton-principal">${icone('plus', 18)}${formuleDe(profil) === 'autonomie' ? 'NOUVEAU BILAN DU MOIS' : 'NOUVEAU BILAN DE LA SEMAINE'}</a>
  `);
  afficherPhotos(racine);
  brancherRetours(racine);
  if (bilans.some((b) => retourEstNouveau(b, profil.id))) {
    marquerRetoursVus(profil.id);
    document.dispatchEvent(new CustomEvent('messages-lus'));
  }
  await blocCharges(racine.querySelector('#charges'), profil.id, true);
}

// ───────────── Suivi des charges (utilisé aussi dans la fiche coach) ─────────────
const EXERCICES_COURANTS = [
  'Hip thrust', 'Squat', 'Squat bulgare', 'Fentes', 'Fentes marchées', 'Soulevé de terre',
  'Soulevé de terre roumain', 'Presse à cuisses', 'Leg curl', 'Leg extension', 'Abduction machine',
  'Kickback poulie', 'Good morning', 'Step-up', 'Glute bridge', 'Hack squat', 'Développé couché',
  'Développé militaire', 'Tirage vertical', 'Rowing', 'Élévations latérales', 'Curl biceps', 'Extension triceps'
];

function detailSerie(c) {
  return c.series && c.reps ? `${c.series} × ${c.reps}` : c.reps ? `${c.reps} reps` : '';
}

// Regroupe les charges par exercice (le plus récemment travaillé en premier)
function parExercice(charges) {
  const groupes = new Map();
  for (const c of charges) {
    if (!groupes.has(c.exercice)) groupes.set(c.exercice, []);
    groupes.get(c.exercice).push(c);
  }
  return [...groupes.entries()]
    .map(([exercice, liste]) => ({ exercice, liste }))
    .sort((a, b) => b.liste[b.liste.length - 1].date.localeCompare(a.liste[a.liste.length - 1].date));
}

export async function blocCharges(zone, eleveId, modifiable) {
  if (!zone) return;
  const charges = await api.listCharges(eleveId);
  const groupes = parExercice(charges);
  const cartes = groupes.map(({ exercice, liste }) => {
    const premier = liste[0], dernier = liste[liste.length - 1];
    const record = Math.max(...liste.map((c) => Number(c.poids)));
    const progression = Number(dernier.poids) - Number(premier.poids);
    return `<button class="ligne-charge" data-exercice="${esc(exercice)}">
      <span class="ligne-charge-texte"><strong>${esc(exercice)}</strong>
        <span class="petit">${dateCourte(dernier.date)}${detailSerie(dernier) ? ` · ${detailSerie(dernier)}` : ''} · record ${nombre(record)} kg</span></span>
      <span class="ligne-charge-valeur"><strong>${nombre(dernier.poids)} kg</strong>
        ${liste.length > 1 ? `<small class="${progression > 0 ? 'vert' : 'gris'}">${ecart(progression)} kg</small>` : ''}</span>
      ${icone('chevron', 18, 'var(--doux)')}
    </button>`;
  }).join('');

  zone.innerHTML = `<section class="carte">
    <div class="ligne-entre"><div class="surtitre-carte">${modifiable ? 'MES CHARGES' : 'CHARGES'}</div>
      ${modifiable ? `<button class="bouton-contour compact" id="noter-charge">${icone('plus', 16)}Noter</button>` : ''}</div>
    <div class="liste-charges">${cartes || `<p class="vide">${modifiable
      ? 'Note tes charges après chaque séance pour suivre ta progression exercice par exercice.'
      : 'Aucune charge notée pour le moment.'}</p>`}</div>
  </section>`;

  const recharger = () => blocCharges(zone, eleveId, modifiable);
  zone.querySelector('#noter-charge')?.addEventListener('click', () =>
    formulaireCharge(eleveId, groupes.map((g) => g.exercice), '', recharger));
  zone.querySelectorAll('[data-exercice]').forEach((b) => b.addEventListener('click', () => {
    const groupe = groupes.find((g) => g.exercice === b.dataset.exercice);
    detailCharge(eleveId, groupe, groupes.map((g) => g.exercice), modifiable, recharger);
  }));
}

function detailCharge(eleveId, { exercice, liste }, exercices, modifiable, recharger) {
  const historique = [...liste].reverse().map((c) => `<div class="historique-ligne">
      <span class="petit">${dateCourte(c.date)}</span>
      <strong>${nombre(c.poids)} kg</strong>
      <span class="petit">${detailSerie(c)}</span>
      ${modifiable ? `<button class="bouton-icone" data-suppr-charge="${esc(c.id)}" aria-label="Supprimer la charge du ${dateCourte(c.date)}">${icone('poubelle', 16)}</button>` : '<span></span>'}
      ${c.note ? `<span class="petit historique-note">« ${esc(c.note)} »</span>` : ''}
    </div>`).join('');
  const f = fenetre(exercice, `
    ${courbe(liste.map((c) => ({ valeur: c.poids })), {
      libelle: `Charges sur ${exercice}`, vide: 'La courbe apparaîtra à partir de deux séances notées.'
    })}
    <div class="historique">${historique}</div>
    ${modifiable ? `<button class="bouton-principal" id="noter-meme">${icone('plus', 18)}NOTER UNE NOUVELLE CHARGE</button>` : ''}`);
  f.querySelector('#noter-meme')?.addEventListener('click', () => formulaireCharge(eleveId, exercices, exercice, recharger));
  f.querySelectorAll('[data-suppr-charge]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Supprimer cette charge ?')) return;
    await pendant(b, '…', () => api.deleteCharge(b.dataset.supprCharge));
    fermerFenetre();
    toast('Charge supprimée.');
    recharger();
  }));
}

function formulaireCharge(eleveId, exercices, exercice, recharger) {
  const suggestions = [...new Set([...exercices, ...EXERCICES_COURANTS])];
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const f = fenetre('Noter une charge', `<form class="formulaire">
    <label>Exercice<input name="exercice" list="liste-exercices" value="${esc(exercice)}" required placeholder="Ex. : Hip thrust" autocomplete="off"></label>
    <datalist id="liste-exercices">${suggestions.map((e) => `<option value="${esc(e)}"></option>`).join('')}</datalist>
    <label>Charge<span class="avec-unite"><input name="poids" type="number" inputmode="decimal" step="0.5" min="0" required><em>kg</em></span></label>
    <div class="grille-3">
      <label>Séries<input name="series" type="number" inputmode="numeric" min="1" step="1" placeholder="4"></label>
      <label>Répétitions<input name="reps" type="number" inputmode="numeric" min="1" step="1" placeholder="10"></label>
      <label>Date<input name="date" type="date" value="${aujourdhui}" max="${aujourdhui}" required></label>
    </div>
    <label>Remarque (facultatif)<input name="note" placeholder="Ex. : dernière série difficile"></label>
    <button class="bouton-principal" type="submit">${icone('check', 18)}ENREGISTRER</button>
  </form>`);
  if (exercice) f.querySelector('[name=poids]').focus();
  f.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const entier = (k) => (d.get(k) === '' ? null : Math.round(Number(d.get(k))));
    const nom = d.get('exercice').trim();
    const poids = Number(d.get('poids'));
    // Même nom qu'un exercice déjà noté, sans tenir compte des majuscules
    const existant = exercices.find((x) => x.toLowerCase() === nom.toLowerCase()) || nom;
    const avant = (await api.listCharges(eleveId)).filter((c) => c.exercice === existant);
    await pendant(e.submitter, 'Enregistrement…', () => api.addCharge(eleveId, {
      exercice: existant, poids, series: entier('series'), reps: entier('reps'),
      date: d.get('date'), note: d.get('note').trim()
    }));
    fermerFenetre();
    const record = avant.length && poids > Math.max(...avant.map((c) => Number(c.poids)));
    toast(record ? `Nouveau record sur ${existant}, bravo !` : 'Charge enregistrée.');
    recharger();
  });
}

export async function afficherPhotos(racine) {
  for (const cadre of racine.querySelectorAll('[data-chemin]')) {
    const url = await api.mediaUrl(cadre.dataset.chemin);
    if (url) cadre.innerHTML = `<img src="${esc(url)}" alt="">`;
  }
}

// ───────────── Formulaire de bilan ─────────────
async function bilan(racine, profil) {
  const champ = (nom, libelle, unite, pas = '0.1') =>
    `<label>${libelle}<span class="avec-unite"><input name="${nom}" type="number" inputmode="decimal" step="${pas}" min="0"><em>${unite}</em></span></label>`;
  const photo = (cote, libelle) =>
    `<label class="choix-photo">${icone('photo', 22, 'var(--accent)')}<span>${libelle}</span><input type="file" name="${cote}" accept="image/*"></label>`;

  racine.innerHTML = page(profil, 'progres', `
    <header class="entete"><a href="#/progres" class="bouton-rond" aria-label="Retour">${icone('retour', 20)}</a>
      <div><div class="surtitre">MON SUIVI</div><h1>${formuleDe(profil) === 'autonomie' ? 'Bilan du mois' : 'Bilan de la semaine'}</h1></div></header>
    <form class="formulaire" id="form-bilan">
      <section class="carte"><div class="surtitre-carte">MENSURATIONS</div>
        ${champ('poids', 'Poids', 'kg')}
        <div class="grille-3">${champ('taille', 'Taille', 'cm')}${champ('hanches', 'Hanches', 'cm')}${champ('cuisse', 'Cuisse', 'cm')}</div>
      </section>
      <section class="carte"><div class="surtitre-carte">PHOTOS</div>
        <div class="grille-3">${photo('face', 'Face')}${photo('profil', 'Profil')}${photo('dos', 'Dos')}</div>
      </section>
      <section class="carte"><div class="surtitre-carte">${formuleDe(profil) === 'autonomie' ? 'MON ÉTAT DU MOIS' : 'MON ÉTAT DE LA SEMAINE'}</div>
        <p class="petit">Glisse chaque curseur de 1 à 10 pour que ta coach sache comment tu te sens.</p>
        ${curseursHtml()}
      </section>
      <section class="carte"><div class="surtitre-carte">MON RESSENTI</div>
        <textarea name="ressenti" rows="4" placeholder="Faim, digestion, séances difficiles, moral…"></textarea>
      </section>
      <button class="bouton-principal" type="submit">${icone('check', 18)}ENVOYER MON BILAN</button>
    </form>
  `);

  racine.querySelectorAll('.choix-photo input').forEach((entree) => entree.addEventListener('change', () => {
    entree.parentElement.classList.toggle('choisie', entree.files.length > 0);
  }));
  brancherCurseurs(racine.querySelector('#form-bilan'));

  racine.querySelector('#form-bilan').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const num = (k) => (d.get(k) === '' ? null : Number(d.get(k)));
    const fichier = (k) => (d.get(k)?.size ? d.get(k) : null);
    await pendant(e.submitter, 'Envoi en cours…', () => api.addBilan(profil.id, {
      poids: num('poids'), taille: num('taille'), hanches: num('hanches'), cuisse: num('cuisse'),
      ressenti: d.get('ressenti').trim(), ...lireCurseurs(e.target)
    }, { face: fichier('face'), profil: fichier('profil'), dos: fichier('dos') }));
    toast('Bilan envoyé à ta coach, bravo !');
    location.hash = '#/progres';
  });
}

// ───────────── Chat avec la coach ─────────────
async function chat(racine, profil) {
  racine.innerHTML = page(profil, 'chat', '<div class="chat-plein" id="chat-zone"></div>');
  await conversation(racine.querySelector('#chat-zone'), {
    eleveId: profil.id, moiCoach: false,
    titre: `Coach ${NOM_COACH}`, sousTitre: 'Réponse en général sous 24 h',
    avatar: '<img src="img/coach.jpg" alt="" class="avatar-coach">'
  });
}

export const ecransEleve = { accueil, training, nutrition, mouvement, videotheque, posing, progres, bilan, chat };

// Fonction nécessaire pour ouvrir chaque écran de coaching (voir formules.js)
const DROIT_ECRAN = { training: 'plan_perso', nutrition: 'plan_perso', mouvement: 'corrections', posing: 'posing', bilan: 'bilans', chat: 'messagerie' };

// Ouvre l'écran demandé selon la formule de l'élève. Renvoie false si la page n'existe pas pour elle.
export async function ouvrirEleve(racine, profil, route) {
  if (!compteValide(profil)) { ecranAttente(racine, profil); return true; }
  if (route === 'compte') { await compte(racine, profil); return true; }
  if (!accesOuvert(profil)) { ecranFerme(racine, profil); return true; }
  if (route === 'offres') {
    // Page réservée aux abonnées App : contrôlée ici ET par la base de données
    if (!aAcces(profil, 'offres')) return false;
    await offres(racine, profil);
    return true;
  }
  if (estApp(profil)) {
    // Première connexion : questionnaire (programme + besoins) avant tout le reste
    if (profil.app === undefined) profil.app = await api.getProfilApp(profil.id);
    if (!profil.app?.complete_le) { await questionnaire(racine, profil); return true; }
    if (route === 'videotheque') { await videotheque(racine, profil); return true; }
    const ecran = ecransApp[route];
    if (!ecran) return false;
    await ecran(racine, profil);
    return true;
  }
  const ecran = ecransEleve[route];
  if (!ecran || (DROIT_ECRAN[route] && !aAcces(profil, DROIT_ECRAN[route]))) return false;
  await ecran(racine, profil);
  return true;
}
