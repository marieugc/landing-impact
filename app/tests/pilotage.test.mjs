// Tests du module Pilotage (taux du tunnel, calcul à l'envers, goulot, meilleures semaines, import CSV).
// Lancer : node --test app/tests/pilotage.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  tunnel, comparer, calculEnvers, goulot, meilleuresSemaines, performanceSources, performanceContenus, r1DuContenu,
  classementObjections, caDuMois, decisionsEnRetard, lireCSV, lireNombre, preparerImportAppels, preparerImportContenus,
  periodeSemaine, periodeMois, periodePrecedente, lundi, plusJours, estPresente, construireDonneesAnalyse, REGLAGES_DEFAUT
} from '../js/pilotage-calcul.js';

const SEMAINE = periodeSemaine('2026-11-25'); // lundi 23 → dimanche 29 novembre 2026
const appel = (date, type, extra = {}) => ({ date, prenom: 'X', type, presente: true, ...extra });

test('semaines du lundi au dimanche, mois et période précédente', () => {
  assert.equal(lundi('2026-11-29'), '2026-11-23'); // dimanche
  assert.equal(lundi('2026-11-23'), '2026-11-23'); // lundi
  assert.deepEqual(SEMAINE, { type: 'semaine', debut: '2026-11-23', fin: '2026-11-29' });
  assert.deepEqual(periodeMois('2026-02-10'), { type: 'mois', debut: '2026-02-01', fin: '2026-02-28' });
  assert.equal(periodePrecedente(periodeMois('2026-01-15')).debut, '2025-12-01');
  assert.equal(periodePrecedente(SEMAINE).debut, '2026-11-16');
  assert.equal(plusJours('2026-12-31', 1), '2027-01-01');
});

test('tunnel : volumes et taux à chaque étape', () => {
  const jours = [
    { date: '2026-11-23', conversations: 60, qualifiees: 20 },
    { date: '2026-11-24', conversations: 40, qualifiees: 10 },
    { date: '2026-11-30', conversations: 999 } // semaine suivante : ignoré
  ];
  const appels = [
    ...Array.from({ length: 8 }, (_, i) => appel('2026-11-24', 'R1', { resultat: i < 2 ? 'r2_pose' : 'pas_interessee' })),
    appel('2026-11-25', 'R1', { presente: false, resultat: 'pas_venue' }),
    appel('2026-11-25', 'R1', { presente: null, resultat: 'pas_venue' }), // absente déduite du résultat
    appel('2026-11-26', 'R1', { resultat: 'signee', montant: 1800 }), // signée dès le R1
    appel('2026-11-27', 'R2', { resultat: 'signee', montant: 1800 }),
    appel('2026-11-27', 'R2', { resultat: 'a_relancer' }),
    appel('2026-11-28', 'R2', { presente: false, resultat: 'pas_venue' })
  ];
  const t = tunnel(jours, appels, SEMAINE);
  assert.equal(t.conversations, 100);
  assert.equal(t.qualifiees, 30);
  assert.equal(t.r1, 11);
  assert.equal(t.r1_honores, 9);
  assert.equal(t.r2, 3); // 2 R2 honorés + 1 signée en R1
  assert.equal(t.ventes, 2);
  assert.equal(t.ca, 3600);
  const tx = Object.fromEntries(t.etapes.map((e) => [e.cle, e.taux]));
  assert.equal(tx.conversations, null);
  assert.equal(tx.r1, 0.11);
  assert.equal(tx.r1_honores, 9 / 11);
  assert.equal(tx.r2, 3 / 9);
  assert.equal(tx.ventes, 2 / 3);
  assert.equal(t.closing_global, 2 / 9);
});

test('tunnel vide : aucun taux inventé', () => {
  const t = tunnel([], [], SEMAINE);
  assert.equal(t.vide, true);
  assert.ok(t.etapes.every((e) => e.taux === null));
  assert.equal(goulot(t), null);
});

test('comparaison avec la semaine précédente', () => {
  const jours = [{ date: '2026-11-17', conversations: 50 }, { date: '2026-11-24', conversations: 80 }];
  const appels = [appel('2026-11-18', 'R1'), appel('2026-11-24', 'R1'), appel('2026-11-25', 'R1')];
  const d = comparer(tunnel(jours, appels, SEMAINE), tunnel(jours, appels, periodePrecedente(SEMAINE)));
  assert.equal(d.find((x) => x.cle === 'conversations').valeur, 30);
  assert.equal(d.find((x) => x.cle === 'r1').valeur, 1);
  assert.ok(Math.abs(d.find((x) => x.cle === 'r1').taux - (2 / 80 - 1 / 50)) < 1e-12);
});

test("calcul à l'envers : 15 000 € à 1 800 € = 9 ventes", () => {
  // Taux réels : prise de R1 10 %, présence 80 %, passage R2 50 %, closing 50 %
  const ref = { conversations: 1000, r1: 100, r1_honores: 80, r2: 40, ventes: 20,
    etapes: [{ cle: 'conversations', taux: null }, { cle: 'r1', taux: 0.1 }, { cle: 'r1_honores', taux: 0.8 }, { cle: 'r2', taux: 0.5 }, { cle: 'ventes', taux: 0.5 }] };
  const r = calculEnvers(REGLAGES_DEFAUT, ref);
  assert.equal(r.possible, true);
  assert.equal(r.ventes, 9);
  assert.equal(r.r2, 18);           // 9 / 0,5
  assert.equal(r.r1_honores, 36);   // 18 / 0,5
  assert.equal(r.r1, 45);           // 36 / 0,8
  assert.equal(r.conversations, 450); // 45 / 0,1
  assert.equal(r.conversations_jour, 15);
  assert.equal(r.setters, 1);
  // Avec 1 % de prise de R1 : 4 500 conversations, 150 par jour, 4 setters à 40 / jour
  const r2 = calculEnvers(REGLAGES_DEFAUT, { ...ref, etapes: ref.etapes.map((e) => (e.cle === 'r1' ? { ...e, taux: 0.01 } : e)) });
  assert.equal(r2.conversations, 4500);
  assert.equal(r2.conversations_jour, 150);
  assert.equal(r2.setters, 4);
  // Capacité modifiable dans les réglages
  assert.equal(calculEnvers({ ...REGLAGES_DEFAUT, capacite_setter: 60 }, { ...ref, etapes: r2.taux && ref.etapes.map((e) => (e.cle === 'r1' ? { ...e, taux: 0.01 } : e)) }).setters, 3);
  // Objectif et prix modifiables, arrondi à la vente supérieure
  assert.equal(calculEnvers({ ...REGLAGES_DEFAUT, objectif_ca: 20000, prix_offre: 1800 }, ref).ventes, 12);
});

test("calcul à l'envers impossible sans données : on dit quoi remplir", () => {
  const r = calculEnvers(REGLAGES_DEFAUT, tunnel([], [], SEMAINE));
  assert.equal(r.possible, false);
  assert.equal(r.ventes, 9);
  assert.ok(r.manque.some((m) => m.includes('conversations')));
  const sansVente = tunnel([{ date: '2026-11-24', conversations: 50 }], [appel('2026-11-24', 'R1', { resultat: 'r2_pose' }), appel('2026-11-26', 'R2', { resultat: 'a_relancer' })], SEMAINE);
  const r2 = calculEnvers(REGLAGES_DEFAUT, sansVente);
  assert.equal(r2.possible, false);
  assert.ok(r2.manque.some((m) => m.includes('closing')));
});

test("goulot : l'étape qui perd la plus grande part, ou la plus loin de sa cible", () => {
  const t = { etapes: [
    { cle: 'conversations', valeur: 200, taux: null, depart: null },
    { cle: 'r1', nom_taux: 'Prise de R1', libelle: 'R1 réservés', valeur: 10, taux: 0.05, depart: 200 },
    { cle: 'r1_honores', nom_taux: 'Présence', libelle: 'R1 honorés', valeur: 4, taux: 0.4, depart: 10 },
    { cle: 'r2', nom_taux: 'Passage en R2', libelle: 'R2', valeur: 2, taux: 0.5, depart: 4 },
    { cle: 'ventes', nom_taux: 'Closing', libelle: 'Ventes', valeur: 1, taux: 0.5, depart: 2 }
  ] };
  const g = goulot(t);
  assert.equal(g.cle, 'r1');
  assert.equal(g.perdus, 190);
  // Avec cibles : prise de R1 cible 5 % (atteinte), présence cible 80 % (40 % = moitié) → présence
  const g2 = goulot(t, { r1: 0.05, r1_honores: 0.8 });
  assert.equal(g2.cle, 'r1_honores');
  assert.equal(g2.cible, 0.8);
});

test('meilleures semaines et ce qui les distingue', () => {
  const jours = [], appels = [];
  // 4 semaines : la semaine du 9 novembre a 2 ventes et beaucoup plus de DM
  [['2026-11-02', 40, 0], ['2026-11-09', 120, 2], ['2026-11-16', 50, 1], ['2026-11-23', 45, 0]].forEach(([d, conv, ventes]) => {
    jours.push({ date: d, conversations: conv, contenus: 3 });
    appels.push(appel(d, 'R1', { source: 'mot_cle', resultat: 'r2_pose' }));
    for (let i = 0; i < ventes; i++) appels.push(appel(plusJours(d, 2), 'R2', { resultat: 'signee', montant: 1800, source: 'mot_cle' }));
  });
  const m = meilleuresSemaines(jours, appels, []);
  assert.equal(m.assez, true);
  assert.deepEqual(m.semaines.map((s) => s.periode.debut), ['2026-11-09', '2026-11-16', '2026-11-23']);
  const p = m.semaines[0].points.find((x) => x.cle === 'conversations');
  assert.equal(p.valeur, 120);
  assert.equal(p.moyenne, 40); // comparée aux semaines hors du top 3
  assert.equal(m.semaines[0].points.find((x) => x.cle === 'source').valeur, 'mot_cle');
  assert.equal(meilleuresSemaines(jours.slice(0, 1), appels.slice(0, 1), []).assez, false);
});

test('performance par source et par contenu (R1 calculés depuis le journal)', () => {
  const contenus = [{ id: 'c1', date: '2026-11-20', vues: 5000, dm: 12, r1_manuel: 9 }, { id: 'c2', date: '2026-11-21', vues: 90000, dm: 3, r1_manuel: 2 }];
  const appels = [
    appel('2026-11-22', 'R1', { source: 'mot_cle', contenu_id: 'c1' }),
    appel('2026-11-22', 'R1', { source: 'mot_cle', contenu_id: 'c1', resultat: 'signee', montant: 1800 }),
    appel('2026-11-23', 'R1', { source: 'story', presente: false })
  ];
  assert.deepEqual(r1DuContenu(contenus[0], appels), { valeur: 2, calcule: true });
  assert.deepEqual(r1DuContenu(contenus[1], appels), { valeur: 2, calcule: false });
  const pc = performanceContenus(contenus, appels);
  assert.equal(pc[0].id, 'c1'); // une vente, malgré moins de vues
  assert.equal(pc[0].ca, 1800);
  const ps = performanceSources(appels);
  assert.equal(ps[0].source, 'mot_cle');
  assert.equal(ps[0].closing, 0.5);
  assert.equal(ps.find((s) => s.source === 'story').presence, 0);
});

test('objections : fréquence et non-signées', () => {
  const appels = [
    appel('2026-11-20', 'R1', { objection: 'Le prix', resultat: 'pas_interessee' }),
    appel('2026-11-21', 'R1', { objection: 'le  prix ', resultat: 'a_relancer' }),
    appel('2026-11-21', 'R2', { objection: 'Le prix', resultat: 'signee' }),
    appel('2026-11-22', 'R1', { objection: 'Pas le temps', resultat: 'pas_interessee' }),
    appel('2026-11-22', 'R1', { objection: 'Mon conjoint', resultat: 'signee' })
  ];
  const o = classementObjections(appels);
  assert.equal(o.frequentes[0].objection, 'Le prix');
  assert.equal(o.frequentes[0].total, 3);
  assert.equal(o.frequentes[0].non_signees, 2);
  assert.deepEqual(o.non_signees.map((x) => x.objection), ['Le prix', 'Pas le temps']);
});

test('CA du mois et ce qu\'il reste à signer', () => {
  const appels = [appel('2026-11-03', 'R2', { resultat: 'signee', montant: 1800 }), appel('2026-11-20', 'R1', { resultat: 'signee', montant: 1800 }),
    appel('2026-10-30', 'R2', { resultat: 'signee', montant: 1800 })];
  const c = caDuMois(appels, REGLAGES_DEFAUT, '2026-11-28');
  assert.equal(c.ca, 3600);
  assert.equal(c.reste, 11400);
  assert.equal(c.ventes_restantes, 7); // 11 400 / 1 800 = 6,33 → 7
  assert.equal(c.jours_restants, 3);   // 28, 29, 30
});

test('décisions en retard', () => {
  const d = [{ decision: 'A', statut: 'a_faire', echeance: '2026-11-20' }, { decision: 'B', statut: 'faite', echeance: '2026-11-01' },
    { decision: 'Recruter une setter', statut: 'a_faire', echeance: null }, { decision: 'C', statut: 'en_cours', echeance: '2026-11-30' }];
  assert.deepEqual(decisionsEnRetard(d, '2026-11-28').map((x) => x.decision), ['A']);
});

test('présence déduite', () => {
  assert.equal(estPresente({ resultat: 'pas_venue' }), false);
  assert.equal(estPresente({ resultat: 'signee' }), true);
  assert.equal(estPresente({}), null);
  assert.equal(estPresente({ presente: false, resultat: 'signee' }), false);
});

test('lecture CSV : séparateurs, guillemets, retours à la ligne', () => {
  assert.deepEqual(lireCSV('a;b\n1;"x;y"\n'), [['a', 'b'], ['1', 'x;y']]);
  assert.deepEqual(lireCSV('﻿a,b\r\n"il dit ""non""","ligne1\nligne2"'), [['a', 'b'], ['il dit "non"', 'ligne1\nligne2']]);
  assert.equal(lireNombre('1 800 €'), 1800);
  assert.equal(lireNombre('1.800'), 1800);
  assert.equal(lireNombre('1800,50'), 1800.5);
  assert.equal(lireNombre(''), null);
});

test('import des appels depuis un tableau', () => {
  const csv = [
    'Date;Prénom;Type;Source;Contenu;Présente;Résultat;Montant;Objection principale;Ce que j\'ai appris',
    '28/11/2026;Julie;R1;Mot-clé;https://insta/reel1;oui;R2 posé;;Le prix;Elle compare avec la salle',
    '2026-11-27;Sarah;r2;DM setter;;;Signée;1 800 €;;',
    '27/11/26;Inès;R1;story;;;Pas venue;;;',
    '31/02/2026;Erreur;R1;;;;;;;',
    '2026-11-27;Sarah;R2;;;;Signée;1800;;'
  ].join('\n');
  const r = preparerImportAppels(csv, [{ id: 'c1', lien: 'https://insta/reel1' }]);
  assert.equal(r.lignes.length, 3);
  assert.equal(r.erreurs.length, 1);
  assert.equal(r.doublons, 1);
  const [julie, sarah, ines] = r.lignes;
  assert.equal(julie.date, '2026-11-28');
  assert.equal(julie.contenu_id, 'c1');
  assert.equal(julie.source, 'mot_cle');
  assert.equal(julie.resultat, 'r2_pose');
  assert.equal(julie.objection, 'Le prix');
  assert.equal(julie.appris, 'Elle compare avec la salle');
  assert.equal(sarah.type, 'R2');
  assert.equal(sarah.montant, 1800);
  assert.equal(sarah.presente, true);
  assert.equal(sarah.source, 'dm_setter');
  assert.equal(ines.date, '2026-11-27');
  assert.equal(ines.presente, false);
  assert.equal(preparerImportAppels('nom;truc\nA;B').lignes.length, 0);
});

test('import des contenus depuis un tableau', () => {
  const csv = 'date,lien,type,format,hook,mot-clé,vues,abonnés,DM,R1\n2026-11-20,https://a,MOFU objection,Face caméra,"Le prix, parlons-en",PRIX,"12 400",35,14,3\n2026-11-21,https://a,TOFU,7 secondes,x,,100,,,';
  const r = preparerImportContenus(csv);
  assert.equal(r.lignes.length, 1);
  assert.equal(r.doublons, 1);
  const c = r.lignes[0];
  assert.equal(c.type, 'mofu_objection');
  assert.equal(c.format, 'face_camera');
  assert.equal(c.sujet, 'Le prix, parlons-en');
  assert.equal(c.vues, 12400);
  assert.equal(c.r1_manuel, 3);
});

test("données de l'analyse : uniquement la période, transcripts raccourcis signalés", () => {
  const long = 'a'.repeat(400000);
  const appels = [appel('2026-11-24', 'R1', { transcript: long }), appel('2026-11-25', 'R1', { transcript: long }), appel('2026-10-01', 'R1')];
  const r = construireDonneesAnalyse({ type: 'semaine', aujourdhui: '2026-11-29', jours: [], appels, contenus: [], decisions: [{ decision: 'Recruter une setter', statut: 'a_faire' }], reglages: REGLAGES_DEFAUT });
  assert.equal(r.donnees.appels_periode.length, 2);
  assert.equal(r.transcripts_raccourcis, 2);
  assert.ok(r.donnees.appels_periode[0].transcript.length <= 300020);
  assert.equal(r.donnees.decisions_en_cours[0].decision, 'Recruter une setter');
  assert.equal(r.donnees.tunnel_periode.r1_reserves, 2);
});
