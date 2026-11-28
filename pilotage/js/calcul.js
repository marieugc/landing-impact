// PILOTAGE — calculs du tableau de bord business (sans affichage, testés dans app/tests/pilotage.test.mjs).
// Tunnel : conversations DM → R1 réservés → R1 honorés → R2 → ventes → CA.
// Toutes les dates sont des chaînes « AAAA-MM-JJ » (heure locale), les semaines vont du lundi au dimanche.

// ───────────── Listes de choix ─────────────
export const COMPTEURS = [
  { cle: 'conversations', libelle: 'Conversations DM ouvertes' },
  { cle: 'qualifiees', libelle: 'Conversations qualifiées' },
  { cle: 'relances', libelle: 'Relances envoyées' },
  { cle: 'mots_cles', libelle: 'Mots-clés commentés' },
  { cle: 'abonnes', libelle: 'Abonnés gagnés' },
  { cle: 'contenus', libelle: 'Contenus postés' }
];
export const SOURCES = {
  mot_cle: 'Mot-clé contenu', story: 'Story', dm_setter: 'DM setter',
  dm_moi: 'DM moi', recommandation: 'Recommandation', autre: 'Autre'
};
export const RESULTATS = {
  signee: 'Signée', r2_pose: 'R2 posé', a_relancer: 'À relancer',
  pas_interessee: 'Pas intéressée', pas_venue: 'Pas venue'
};
export const TYPES_CONTENU = {
  tofu: 'TOFU', mofu_croyance: 'MOFU croyance', mofu_actionnable: 'MOFU actionnable',
  mofu_objection: 'MOFU objection', bofu: 'BOFU', connexion: 'Connexion', story_sequence: 'Story séquence'
};
export const FORMATS = {
  face_camera: 'Face caméra', carrousel: 'Carrousel', s12: '12 secondes', s7: '7 secondes', story: 'Story'
};
export const STATUTS_DECISION = { a_faire: 'À faire', en_cours: 'En cours', faite: 'Faite', abandonnee: 'Abandonnée' };
export const REGLAGES_DEFAUT = { objectif_ca: 15000, prix_offre: 1800, capacite_setter: 40, semaines_reference: 12, cibles: {} };

// ───────────── Dates ─────────────
const deux = (n) => String(n).padStart(2, '0');
export function dateLocale(d = new Date()) {
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}
const versDate = (iso) => new Date(`${iso}T12:00:00`);
export function plusJours(iso, n) {
  const d = versDate(iso);
  d.setDate(d.getDate() + n);
  return dateLocale(d);
}
export const jourSemaine = (iso) => versDate(iso).getDay(); // 0 = dimanche
export function lundi(iso) {
  return plusJours(iso, -((jourSemaine(iso) + 6) % 7));
}
export function periodeSemaine(iso) {
  const debut = lundi(iso);
  return { type: 'semaine', debut, fin: plusJours(debut, 6) };
}
export function periodeMois(iso) {
  const [a, m] = iso.split('-').map(Number);
  const dernier = new Date(a, m, 0).getDate();
  return { type: 'mois', debut: `${a}-${deux(m)}-01`, fin: `${a}-${deux(m)}-${deux(dernier)}` };
}
export function periodePrecedente(p) {
  return p.type === 'mois' ? periodeMois(plusJours(p.debut, -1)) : periodeSemaine(plusJours(p.debut, -7));
}
export const dansPeriode = (date, p) => !!date && date >= p.debut && date <= p.fin;
export const joursEntre = (a, b) => Math.round((versDate(b) - versDate(a)) / 864e5);

// ───────────── Outils ─────────────
export function taux(num, den) {
  return den > 0 ? num / den : null;
}
const nb = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : 0);
// Présente : ce qui est coché, sinon déduit du résultat (« pas venue » = absente)
export function estPresente(a) {
  if (a.presente === true || a.presente === false) return a.presente;
  if (a.resultat === 'pas_venue') return false;
  return a.resultat ? true : null;
}
export const estSignee = (a) => a.resultat === 'signee';

// ───────────── Tunnel ─────────────
export const ETAPES = [
  { cle: 'conversations', libelle: 'Conversations DM' },
  { cle: 'r1', libelle: 'R1 réservés', nom_taux: 'Prise de R1' },
  { cle: 'r1_honores', libelle: 'R1 honorés', nom_taux: 'Présence' },
  { cle: 'r2', libelle: 'R2', nom_taux: 'Passage en R2' },
  { cle: 'ventes', libelle: 'Ventes', nom_taux: 'Closing' }
];

// Une vente signée dès le R1 compte aussi comme passée en R2 : le tunnel reste lisible (jamais plus de ventes que de R2).
export function tunnel(jours, appels, periode) {
  const j = jours.filter((x) => dansPeriode(x.date, periode));
  const a = appels.filter((x) => dansPeriode(x.date, periode));
  const somme = (cle) => j.reduce((s, x) => s + nb(x[cle]), 0);
  const r1 = a.filter((x) => x.type === 'R1');
  const r1Honores = r1.filter((x) => estPresente(x) === true);
  const r2Honores = a.filter((x) => x.type === 'R2' && estPresente(x) === true);
  const signeesR1 = r1.filter(estSignee);
  const ventes = a.filter(estSignee);
  const valeurs = {
    conversations: somme('conversations'),
    r1: r1.length,
    r1_honores: r1Honores.length,
    r2: r2Honores.length + signeesR1.length,
    ventes: ventes.length
  };
  const etapes = ETAPES.map((e, i) => ({
    ...e,
    valeur: valeurs[e.cle],
    taux: i ? taux(valeurs[e.cle], valeurs[ETAPES[i - 1].cle]) : null,
    depart: i ? valeurs[ETAPES[i - 1].cle] : null
  }));
  return {
    periode,
    jours_saisis: j.length,
    ...valeurs,
    qualifiees: somme('qualifiees'),
    relances: somme('relances'),
    mots_cles: somme('mots_cles'),
    abonnes: somme('abonnes'),
    contenus: somme('contenus'),
    r2_pas_venues: a.filter((x) => x.type === 'R2' && estPresente(x) === false).length,
    signees_r1: signeesR1.length,
    ca: ventes.reduce((s, x) => s + nb(x.montant), 0),
    closing_global: taux(ventes.length, r1Honores.length),
    etapes,
    vide: !j.length && !a.length
  };
}

// Écarts avec une autre période (semaine ou mois précédent) : valeurs et taux
export function comparer(actuel, avant) {
  return actuel.etapes.map((e, i) => ({
    cle: e.cle,
    valeur: e.valeur - avant.etapes[i].valeur,
    taux: e.taux != null && avant.etapes[i].taux != null ? e.taux - avant.etapes[i].taux : null
  })).concat([{ cle: 'ca', valeur: actuel.ca - avant.ca, taux: null }]);
}

// ───────────── Objectif ─────────────
export function ventesObjectifMois(r) {
  return r.prix_offre > 0 ? Math.ceil(r.objectif_ca / r.prix_offre) : null;
}
// 52 semaines / 12 mois
export const SEMAINES_PAR_MOIS = 52 / 12;

// Période de référence pour les taux réels : les N dernières semaines complètes ou en cours
export function periodeReference(aujourdhui, semaines = 12) {
  const fin = plusJours(lundi(aujourdhui), 6);
  return { type: 'reference', debut: plusJours(lundi(aujourdhui), -7 * (Math.max(1, semaines) - 1)), fin };
}

// Calcul à l'envers : avec les taux réels, combien il faut de R2, R1, conversations pour l'objectif du mois
export function calculEnvers(reglages, ref, joursParMois = 30) {
  const ventes = ventesObjectifMois(reglages);
  const t = Object.fromEntries(ref.etapes.slice(1).map((e) => [e.cle, e.taux]));
  const manque = [];
  if (!ventes) manque.push("Renseigne le prix de l'offre dans les réglages.");
  if (!ref.conversations) manque.push('Saisis tes conversations DM du jour (onglet Ma journée).');
  if (!ref.r1) manque.push("Ajoute tes R1 dans le journal d'appels.");
  else if (!ref.r1_honores) manque.push('Indique si tes prospects sont venues à leur R1.');
  if (ref.r1_honores && !ref.r2) manque.push('Ajoute tes R2 (ou une vente signée en R1).');
  if (ref.r2 && !ref.ventes) manque.push("Aucune vente enregistrée sur la période : il en faut au moins une pour calculer ton taux de closing.");
  if (manque.length) return { possible: false, ventes, manque, taux: t };
  const r2 = Math.ceil(ventes / t.ventes);
  const r1Honores = Math.ceil(r2 / t.r2);
  const r1 = Math.ceil(r1Honores / t.r1_honores);
  const conversations = Math.ceil(r1 / t.r1);
  const parJour = conversations / joursParMois;
  const capacite = Math.max(1, nb(reglages.capacite_setter) || 40);
  return {
    possible: true, ventes, taux: t, r2, r1_honores: r1Honores, r1, conversations,
    conversations_jour: Math.ceil(parJour * 10) / 10,
    setters: Math.ceil(parJour / capacite),
    capacite,
    par_semaine: {
      ventes: ventes / SEMAINES_PAR_MOIS, r1: r1 / SEMAINES_PAR_MOIS, conversations: conversations / SEMAINES_PAR_MOIS
    }
  };
}

// ───────────── Goulot d'étranglement ─────────────
// L'étape qui perd la plus grande part de monde. Si des taux cibles sont réglés, c'est l'étape la plus loin de sa cible.
export function goulot(t, cibles = {}) {
  const etapes = t.etapes.slice(1).filter((e) => e.taux != null && e.depart > 0);
  if (!etapes.length) return null;
  const avecCible = etapes.filter((e) => nb(cibles[e.cle]) > 0);
  let pire;
  if (avecCible.length) {
    pire = avecCible.reduce((a, b) => (b.taux / cibles[b.cle] < a.taux / cibles[a.cle] ? b : a));
    if (pire.taux >= cibles[pire.cle]) pire = etapes.reduce((a, b) => (b.taux < a.taux ? b : a));
  } else {
    pire = etapes.reduce((a, b) => (b.taux < a.taux ? b : a));
  }
  return {
    cle: pire.cle, etape: pire.nom_taux, avant: ETAPES[ETAPES.findIndex((e) => e.cle === pire.cle) - 1].libelle,
    apres: pire.libelle, taux: pire.taux, perdus: pire.depart - pire.valeur, depart: pire.depart,
    cible: nb(cibles[pire.cle]) > 0 ? Number(cibles[pire.cle]) : null
  };
}

// ───────────── Semaines ─────────────
export function semainesAvecDonnees(jours, appels, contenus = []) {
  const cles = new Set([...jours, ...appels, ...contenus].filter((x) => x.date).map((x) => lundi(x.date)));
  return [...cles].sort();
}

export function sourcesDe(appels) {
  const compte = {};
  appels.filter((a) => a.type === 'R1').forEach((a) => { const s = a.source || 'non_renseignee'; compte[s] = (compte[s] || 0) + 1; });
  return Object.entries(compte).sort((a, b) => b[1] - a[1]).map(([source, r1]) => ({ source, r1 }));
}

// Classement des semaines : ventes, puis CA, puis R1 honorés, puis conversations
export function meilleuresSemaines(jours, appels, contenus, n = 3) {
  const semaines = semainesAvecDonnees(jours, appels, contenus).map((debut) => {
    const p = periodeSemaine(debut);
    const t = tunnel(jours, appels, p);
    const fiches = contenus.filter((c) => dansPeriode(c.date, p));
    return {
      ...t,
      contenus_postes: Math.max(t.contenus, fiches.length),
      fiches_contenus: fiches,
      sources: sourcesDe(appels.filter((a) => dansPeriode(a.date, p)))
    };
  }).filter((s) => s.ventes || s.r1 || s.conversations);
  if (semaines.length < 2) return { assez: false, semaines: [], total: semaines.length };
  const ordre = (a, b) => b.ventes - a.ventes || b.ca - a.ca || b.r1_honores - a.r1_honores || b.conversations - a.conversations;
  const triees = [...semaines].sort(ordre);
  const top = triees.slice(0, n);
  return {
    assez: true, total: semaines.length,
    semaines: top.map((s) => ({ ...s, points: ceQuiDistingue(s, semaines.filter((x) => !top.includes(x))) }))
  };
}

const moyenne = (liste, f) => (liste.length ? liste.reduce((s, x) => s + f(x), 0) / liste.length : null);
// Ce qui distingue une semaine des autres : écarts d'au moins 20 % sur les volumes et de 5 points sur les taux
export function ceQuiDistingue(s, autres) {
  if (!autres.length) return [];
  const volumes = [
    ['conversations', 'Conversations DM'], ['qualifiees', 'Conversations qualifiées'], ['relances', 'Relances'],
    ['contenus_postes', 'Contenus postés'], ['r1', 'R1 réservés']
  ];
  const points = [];
  for (const [cle, libelle] of volumes) {
    const m = moyenne(autres, (x) => x[cle] || 0);
    const v = s[cle] || 0;
    if (m === null || (v === 0 && m === 0)) continue;
    const ecart = m ? (v - m) / m : 1;
    if (Math.abs(ecart) >= 0.2) points.push({ cle, libelle, valeur: v, moyenne: m, ecart, genre: 'volume' });
  }
  const tauxS = Object.fromEntries(s.etapes.slice(1).map((e) => [e.cle, e]));
  for (const e of ETAPES.slice(1)) {
    const v = tauxS[e.cle].taux;
    const valeursAutres = autres.map((x) => x.etapes.find((y) => y.cle === e.cle).taux).filter((x) => x != null);
    if (v == null || !valeursAutres.length) continue;
    const m = valeursAutres.reduce((a, b) => a + b, 0) / valeursAutres.length;
    if (Math.abs(v - m) >= 0.05) points.push({ cle: e.cle, libelle: e.nom_taux, valeur: v, moyenne: m, ecart: v - m, genre: 'taux' });
  }
  if (s.sources?.length) points.push({ cle: 'source', libelle: 'Source principale des R1', valeur: s.sources[0].source, r1: s.sources[0].r1, genre: 'source' });
  return points;
}

// ───────────── Performance par source et par contenu ─────────────
export function performanceSources(appels) {
  const groupes = {};
  for (const a of appels) {
    const s = a.source || 'non_renseignee';
    const g = groupes[s] ||= { source: s, r1: 0, r1_honores: 0, r2: 0, ventes: 0, ca: 0 };
    if (a.type === 'R1') { g.r1 += 1; if (estPresente(a)) g.r1_honores += 1; }
    if (a.type === 'R2' && estPresente(a)) g.r2 += 1;
    if (estSignee(a)) { g.ventes += 1; g.ca += nb(a.montant); }
  }
  return Object.values(groupes)
    .map((g) => ({ ...g, closing: taux(g.ventes, g.r1_honores), presence: taux(g.r1_honores, g.r1) }))
    .sort((a, b) => b.ventes - a.ventes || b.ca - a.ca || b.r1 - a.r1);
}

// R1 générés : comptés dans le journal d'appels quand des appels sont reliés au contenu, sinon le chiffre saisi à la main
export function r1DuContenu(c, appels) {
  const lies = appels.filter((a) => a.contenu_id === c.id && a.type === 'R1').length;
  if (lies) return { valeur: lies, calcule: true };
  return { valeur: c.r1_manuel != null && c.r1_manuel !== '' ? nb(c.r1_manuel) : null, calcule: false };
}
export function performanceContenus(contenus, appels) {
  return contenus.map((c) => {
    const lies = appels.filter((a) => a.contenu_id === c.id);
    const r1 = r1DuContenu(c, appels);
    const ventes = lies.filter(estSignee);
    return {
      ...c, r1: r1.valeur, r1_calcule: r1.calcule,
      ventes: ventes.length, ca: ventes.reduce((s, a) => s + nb(a.montant), 0)
    };
  }).sort((a, b) => b.ventes - a.ventes || (b.r1 ?? 0) - (a.r1 ?? 0) || nb(b.dm) - nb(a.dm) || nb(b.vues) - nb(a.vues));
}
// Même chose regroupé par type (TOFU, MOFU…) ou par format
export function performanceParGroupe(contenus, appels, cle) {
  const groupes = {};
  for (const c of performanceContenus(contenus, appels)) {
    const g = groupes[c[cle] || 'non_renseigne'] ||= { groupe: c[cle] || 'non_renseigne', contenus: 0, vues: 0, dm: 0, r1: 0, ventes: 0, ca: 0 };
    g.contenus += 1; g.vues += nb(c.vues); g.dm += nb(c.dm); g.r1 += nb(c.r1); g.ventes += c.ventes; g.ca += c.ca;
  }
  return Object.values(groupes).sort((a, b) => b.ventes - a.ventes || b.r1 - a.r1 || b.dm - a.dm);
}

// ───────────── Objections ─────────────
const normaliser = (t) => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function classementObjections(appels) {
  const groupes = new Map();
  for (const a of appels) {
    const cle = normaliser(a.objection);
    if (!cle) continue;
    const g = groupes.get(cle) || { objection: a.objection.trim(), total: 0, non_signees: 0, signees: 0 };
    g.total += 1;
    if (estSignee(a)) g.signees += 1;
    else if (estPresente(a)) g.non_signees += 1;
    groupes.set(cle, g);
  }
  const liste = [...groupes.values()];
  return {
    frequentes: [...liste].sort((a, b) => b.total - a.total || b.non_signees - a.non_signees),
    non_signees: liste.filter((g) => g.non_signees).sort((a, b) => b.non_signees - a.non_signees || b.total - a.total)
  };
}

// ───────────── CA du mois ─────────────
export function caDuMois(appels, reglages, aujourdhui) {
  const p = periodeMois(aujourdhui);
  const ventes = appels.filter((a) => estSignee(a) && dansPeriode(a.date, p));
  const ca = ventes.reduce((s, a) => s + nb(a.montant), 0);
  const objectif = nb(reglages.objectif_ca);
  const reste = Math.max(0, objectif - ca);
  return {
    periode: p, ca, objectif, reste, ventes: ventes.length,
    ventes_objectif: ventesObjectifMois(reglages),
    ventes_restantes: reglages.prix_offre > 0 ? Math.ceil(reste / reglages.prix_offre) : null,
    jours_restants: joursEntre(aujourdhui, p.fin) + 1,
    progression: objectif ? Math.min(1, ca / objectif) : null
  };
}

// ───────────── Décisions ─────────────
export const decisionOuverte = (d) => d.statut === 'a_faire' || d.statut === 'en_cours';
export function decisionsEnRetard(decisions, aujourdhui) {
  return decisions.filter((d) => decisionOuverte(d) && d.echeance && d.echeance < aujourdhui)
    .sort((a, b) => a.echeance.localeCompare(b.echeance));
}

// ───────────── Import CSV ─────────────
// Lit un CSV exporté d'un tableur (séparateur ; , ou tabulation, guillemets, retours à la ligne dans les cellules)
export function lireCSV(texte) {
  const t = String(texte).replace(/^﻿/, '');
  const premiere = t.split(/\r?\n/, 1)[0] || '';
  const compter = (c) => premiere.split(c).length - 1;
  const sep = [';', '\t', ','].reduce((a, b) => (compter(b) > compter(a) ? b : a), ';');
  const lignes = [];
  let ligne = [], cellule = '', guillemets = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (guillemets) {
      if (c === '"' && t[i + 1] === '"') { cellule += '"'; i++; }
      else if (c === '"') guillemets = false;
      else cellule += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) { ligne.push(cellule); cellule = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      ligne.push(cellule); lignes.push(ligne); ligne = []; cellule = '';
    } else cellule += c;
  }
  if (cellule !== '' || ligne.length) { ligne.push(cellule); lignes.push(ligne); }
  return lignes.filter((l) => l.some((x) => x.trim() !== ''));
}

const cleEntete = (t) => normaliser(t).replace(/[^a-z0-9]+/g, ' ').trim();
function lireDateCSV(v) {
  const t = String(v || '').trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valideDate(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return valideDate(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}
function valideDate(a, m, j) {
  const d = new Date(a, m - 1, j);
  return d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === j ? `${a}-${deux(m)}-${deux(j)}` : null;
}
export function lireNombre(v) {
  const t = String(v ?? '').replace(/[\s €]/g, '');
  if (!t) return null;
  const n = Number(t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function lireOuiNon(v) {
  const t = normaliser(v);
  if (!t) return null;
  if (/^(oui|o|yes|y|1|x|vrai|true|venue|presente?)$/.test(t)) return true;
  if (/^(non|n|no|0|faux|false|absente?)$/.test(t)) return false;
  return null;
}
export function lireSource(v) {
  const t = normaliser(v);
  if (!t) return null;
  if (t.includes('setter')) return 'dm_setter';
  if (t.includes('mot')) return 'mot_cle';
  if (t.includes('story')) return 'story';
  if (t.includes('reco')) return 'recommandation';
  if (t.includes('dm') || t.includes('moi')) return 'dm_moi';
  return 'autre';
}
export function lireResultat(v) {
  const t = normaliser(v);
  if (!t) return null;
  if (t.includes('sign') || t === 'vente' || t.includes('close')) return 'signee';
  if (t.includes('pas venu') || t.includes('absent') || t.includes('no show') || t.includes('lapin')) return 'pas_venue';
  if (t.includes('r2')) return 'r2_pose';
  if (t.includes('relan')) return 'a_relancer';
  if (t.includes('pas int') || t.includes('non int') || t.includes('refus') || t.includes('perdu')) return 'pas_interessee';
  return null;
}
export function lireTypeContenu(v) {
  const t = normaliser(v);
  if (!t) return null;
  if (t.includes('tofu')) return 'tofu';
  if (t.includes('bofu')) return 'bofu';
  if (t.includes('mofu') || t.includes('croy') || t.includes('action') || t.includes('object')) {
    if (t.includes('croy')) return 'mofu_croyance';
    if (t.includes('action')) return 'mofu_actionnable';
    if (t.includes('object')) return 'mofu_objection';
    return 'mofu_croyance';
  }
  if (t.includes('connex')) return 'connexion';
  if (t.includes('seq') || t.includes('story')) return 'story_sequence';
  return null;
}
export function lireFormat(v) {
  const t = normaliser(v);
  if (!t) return null;
  if (t.includes('face') || t.includes('camera')) return 'face_camera';
  if (t.includes('carrou') || t.includes('carou')) return 'carrousel';
  if (/\b12\b/.test(t)) return 's12';
  if (/\b7\b/.test(t)) return 's7';
  if (t.includes('story')) return 'story';
  return null;
}

const COLONNES_APPELS = {
  date: ['date', 'date appel', 'jour'],
  prenom: ['prenom', 'nom', 'prospect', 'cliente', 'personne'],
  type: ['type', 'appel', 'type appel', 'r1 r2'],
  source: ['source', 'provenance', 'origine'],
  contenu: ['contenu', 'contenu d origine', 'contenu origine', 'lien contenu', 'reel'],
  presente: ['presente', 'presence', 'venue', 'show', 'present'],
  resultat: ['resultat', 'issue', 'statut', 'resultat appel'],
  montant: ['montant', 'montant signe', 'ca', 'prix', 'encaisse'],
  problematique: ['problematique', 'probleme', 'besoin', 'douleur'],
  objection: ['objection', 'objection principale', 'objections', 'frein'],
  lien_enregistrement: ['enregistrement', 'lien', 'lien enregistrement', 'lien transcript', 'fathom', 'drive', 'video'],
  transcript: ['transcript', 'transcription', 'texte transcript'],
  appris: ['appris', 'ce que j ai appris', 'apprentissage', 'notes', 'note', 'remarques']
};
const COLONNES_CONTENUS = {
  date: ['date', 'date publication', 'jour'],
  lien: ['lien', 'url', 'lien contenu'],
  type: ['type', 'type contenu', 'funnel', 'etape'],
  format: ['format'],
  sujet: ['sujet', 'hook', 'sujet hook', 'accroche', 'titre'],
  mot_cle: ['mot cle', 'mot cle cta', 'cta', 'mot clef'],
  vues: ['vues', 'vue', 'views', 'impressions'],
  abonnes: ['abonnes', 'abonnes gagnes', 'followers'],
  commentaires: ['commentaires', 'commentaires mot cle', 'commentaires mots cles', 'mots cles'],
  dm: ['dm', 'dm generes', 'dms', 'messages'],
  r1_manuel: ['r1', 'r1 generes', 'appels', 'r1 reserves'],
  enregistrements: ['enregistrements', 'sauvegardes', 'saves'],
  partages: ['partages', 'shares', 'partage']
};
function colonnes(entete, schema) {
  const cles = entete.map(cleEntete);
  const index = {};
  for (const [champ, alias] of Object.entries(schema)) {
    const i = cles.findIndex((c) => alias.includes(c));
    if (i >= 0) index[champ] = i;
  }
  return index;
}

// Renvoie { lignes, erreurs, doublons, colonnes } : lignes prêtes à enregistrer
export function preparerImportAppels(texte, contenus = [], existants = []) {
  const [entete = [], ...reste] = lireCSV(texte);
  const idx = colonnes(entete, COLONNES_APPELS);
  const erreurs = [];
  if (idx.date == null || idx.prenom == null) {
    return { lignes: [], doublons: 0, erreurs: ['Le fichier doit avoir au moins une colonne « date » et une colonne « prénom ».'], colonnes: Object.keys(idx) };
  }
  const v = (l, champ) => (idx[champ] == null ? '' : String(l[idx[champ]] ?? '').trim());
  const deja = new Set(existants.map((a) => `${a.date}|${normaliser(a.prenom)}|${a.type}`));
  const lignes = [];
  let doublons = 0;
  reste.forEach((l, n) => {
    const date = lireDateCSV(v(l, 'date'));
    const prenom = v(l, 'prenom');
    if (!date) { erreurs.push(`Ligne ${n + 2} : date illisible (« ${v(l, 'date')} »). Formats acceptés : 2026-11-28 ou 28/11/2026.`); return; }
    if (!prenom) { erreurs.push(`Ligne ${n + 2} : prénom manquant.`); return; }
    const type = /r\s*2/i.test(v(l, 'type')) ? 'R2' : 'R1';
    const contenuTexte = v(l, 'contenu');
    const contenu = contenuTexte ? contenus.find((c) => c.lien && c.lien.trim() === contenuTexte) : null;
    const resultat = lireResultat(v(l, 'resultat'));
    const ligne = {
      date, prenom, type, source: lireSource(v(l, 'source')),
      contenu_id: contenu?.id || null, contenu_libre: contenu ? null : contenuTexte || null,
      presente: lireOuiNon(v(l, 'presente')), resultat,
      montant: resultat === 'signee' ? lireNombre(v(l, 'montant')) : null,
      problematique: v(l, 'problematique') || null, objection: v(l, 'objection') || null,
      lien_enregistrement: v(l, 'lien_enregistrement') || null, transcript: v(l, 'transcript') || null,
      appris: v(l, 'appris') || null
    };
    if (ligne.presente === null) ligne.presente = estPresente(ligne);
    const cle = `${date}|${normaliser(prenom)}|${type}`;
    if (deja.has(cle)) { doublons += 1; return; }
    deja.add(cle);
    lignes.push(ligne);
  });
  return { lignes, erreurs, doublons, colonnes: Object.keys(idx) };
}

export function preparerImportContenus(texte, existants = []) {
  const [entete = [], ...reste] = lireCSV(texte);
  const idx = colonnes(entete, COLONNES_CONTENUS);
  const erreurs = [];
  if (idx.date == null) return { lignes: [], doublons: 0, erreurs: ['Le fichier doit avoir au moins une colonne « date ».'], colonnes: Object.keys(idx) };
  const v = (l, champ) => (idx[champ] == null ? '' : String(l[idx[champ]] ?? '').trim());
  const liens = new Set(existants.map((c) => c.lien?.trim()).filter(Boolean));
  const sujets = new Set(existants.map((c) => `${c.date}|${normaliser(c.sujet)}`));
  const lignes = [];
  let doublons = 0;
  reste.forEach((l, n) => {
    const date = lireDateCSV(v(l, 'date'));
    if (!date) { erreurs.push(`Ligne ${n + 2} : date illisible (« ${v(l, 'date')} »).`); return; }
    const ligne = {
      date, lien: v(l, 'lien') || null, type: lireTypeContenu(v(l, 'type')), format: lireFormat(v(l, 'format')),
      sujet: v(l, 'sujet') || null, mot_cle: v(l, 'mot_cle') || null
    };
    for (const champ of ['vues', 'abonnes', 'commentaires', 'dm', 'r1_manuel', 'enregistrements', 'partages']) {
      const x = lireNombre(v(l, champ));
      ligne[champ] = x == null ? null : Math.round(x);
    }
    const cleSujet = `${date}|${normaliser(ligne.sujet)}`;
    if ((ligne.lien && liens.has(ligne.lien)) || (!ligne.lien && ligne.sujet && sujets.has(cleSujet))) { doublons += 1; return; }
    if (ligne.lien) liens.add(ligne.lien);
    sujets.add(cleSujet);
    lignes.push(ligne);
  });
  return { lignes, erreurs, doublons, colonnes: Object.keys(idx) };
}

export const MODELE_CSV_APPELS = 'date;prénom;type;source;contenu;présente;résultat;montant;problématique;objection;enregistrement;transcript;appris\n';
export const MODELE_CSV_CONTENUS = 'date;lien;type;format;sujet;mot-clé;vues;abonnés;commentaires;dm;r1;enregistrements;partages\n';

// ───────────── Données envoyées à Claude ─────────────
const BUDGET_TRANSCRIPTS = 600000; // caractères au total (environ 150 000 tokens)
const arrondi = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
const resumeTunnel = (t) => ({
  du: t.periode.debut, au: t.periode.fin, jours_saisis: t.jours_saisis,
  conversations_dm: t.conversations, conversations_qualifiees: t.qualifiees, relances: t.relances,
  mots_cles_commentes: t.mots_cles, abonnes_gagnes: t.abonnes, contenus_postes: t.contenus,
  r1_reserves: t.r1, r1_honores: t.r1_honores, r2: t.r2, signees_des_le_r1: t.signees_r1, ventes: t.ventes, ca: t.ca,
  taux: Object.fromEntries(t.etapes.slice(1).map((e) => [e.nom_taux, arrondi(e.taux)]))
});

export function construireDonneesAnalyse({ type, aujourdhui, jours, appels, contenus, decisions, reglages }) {
  const periode = type === 'mois' ? periodeMois(aujourdhui) : periodeSemaine(aujourdhui);
  const avant = periodePrecedente(periode);
  const actuel = tunnel(jours, appels, periode);
  const precedent = tunnel(jours, appels, avant);
  const ref = tunnel(jours, appels, periodeReference(aujourdhui, reglages.semaines_reference));
  const appelsPeriode = appels.filter((a) => dansPeriode(a.date, periode)).sort((a, b) => a.date.localeCompare(b.date));
  const contenusPeriode = contenus.filter((c) => dansPeriode(c.date, periode));
  const titreContenu = new Map(contenus.map((c) => [c.id, c.sujet || c.lien || c.date]));
  // Transcripts : en entier tant que le budget le permet, sinon raccourcis (et c'est signalé)
  const totalTranscripts = appelsPeriode.reduce((s, a) => s + (a.transcript?.length || 0), 0);
  const part = totalTranscripts > BUDGET_TRANSCRIPTS ? Math.floor(BUDGET_TRANSCRIPTS / appelsPeriode.filter((a) => a.transcript).length) : Infinity;
  let raccourcis = 0;
  const semaines = semainesAvecDonnees(jours, appels, contenus).slice(-12).map((d) => resumeTunnel(tunnel(jours, appels, periodeSemaine(d))));
  const meilleures = meilleuresSemaines(jours, appels, contenus);
  return {
    donnees: {
      aujourdhui,
      periode_analysee: { type, du: periode.debut, au: periode.fin },
      objectif: {
        ca_mois: reglages.objectif_ca, prix_offre: reglages.prix_offre, ventes_par_mois: ventesObjectifMois(reglages),
        capacite_setter_conversations_jour: reglages.capacite_setter, taux_cibles: reglages.cibles || {}
      },
      tunnel_periode: resumeTunnel(actuel),
      tunnel_periode_precedente: resumeTunnel(precedent),
      goulot_periode: goulot(actuel, reglages.cibles),
      calcul_a_l_envers: { base: `taux réels des ${reglages.semaines_reference} dernières semaines`, ...calculEnvers(reglages, ref) },
      historique_semaines: semaines,
      meilleures_semaines: meilleures.assez ? meilleures.semaines.map((s) => ({
        ...resumeTunnel(s), sources_r1: s.sources,
        contenus: s.fiches_contenus.map((c) => ({ date: c.date, sujet: c.sujet, type: c.type, format: c.format })),
        ce_qui_la_distingue: s.points
      })) : [],
      ca_du_mois: caDuMois(appels, reglages, aujourdhui),
      performance_sources_toute_periode: performanceSources(appels),
      performance_sources_periode: performanceSources(appelsPeriode),
      performance_contenus: performanceContenus(contenus, appels).slice(0, 25).map((c) => ({
        date: c.date, sujet: c.sujet, lien: c.lien, type: c.type, format: c.format, mot_cle: c.mot_cle, vues: c.vues,
        abonnes: c.abonnes, commentaires_mot_cle: c.commentaires, dm: c.dm, r1: c.r1, r1_calcule_depuis_appels: c.r1_calcule,
        ventes: c.ventes, ca: c.ca, enregistrements: c.enregistrements, partages: c.partages
      })),
      performance_par_type_de_contenu: performanceParGroupe(contenus, appels, 'type'),
      objections: classementObjections(appels),
      saisies_du_jour_periode: jours.filter((j) => dansPeriode(j.date, periode)).sort((a, b) => a.date.localeCompare(b.date))
        .map(({ date, conversations, qualifiees, relances, mots_cles, abonnes, contenus: c }) => ({ date, conversations, qualifiees, relances, mots_cles, abonnes, contenus: c })),
      appels_periode: appelsPeriode.map((a) => {
        let transcript = a.transcript || null;
        if (transcript && transcript.length > part) { transcript = `${transcript.slice(0, part)} […raccourci]`; raccourcis += 1; }
        return {
          date: a.date, prenom: a.prenom, type: a.type, source: a.source, contenu: a.contenu_id ? titreContenu.get(a.contenu_id) : a.contenu_libre,
          presente: estPresente(a), resultat: a.resultat, montant: a.montant, problematique: a.problematique,
          objection: a.objection, ce_que_j_ai_appris: a.appris, transcript
        };
      }),
      contenus_periode: contenusPeriode.map((c) => ({ ...c, id: undefined, created_at: undefined, updated_at: undefined })),
      decisions_en_cours: decisions.filter(decisionOuverte).map((d) => ({ decision: d.decision, pourquoi: d.pourquoi, echeance: d.echeance, statut: d.statut })),
      decisions_recentes_terminees: decisions.filter((d) => !decisionOuverte(d)).slice(0, 10).map((d) => ({ decision: d.decision, statut: d.statut, ce_que_ca_a_donne: d.resultat }))
    },
    periode,
    transcripts_raccourcis: raccourcis
  };
}
