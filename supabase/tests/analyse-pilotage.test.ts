// Tests de la fonction analyse-pilotage (consigne, vérifications, lecture de la réponse), sans réseau.
// Lancer : node --test supabase/tests/analyse-pilotage.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEME, SCHEMA, MODELE, validerCorps, construireMessage, lireResultat, TAILLE_MAX } from '../functions/analyse-pilotage/prompt.ts';

const corpsOk = { type: 'semaine', debut: '2026-11-23', fin: '2026-11-29', donnees: { aujourdhui: '2026-11-29', tunnel_periode: { ventes: 2 } } };

test('la consigne impose le français, les seules données et les 6 parties', () => {
  assert.match(SYSTEME, /français/);
  assert.match(SYSTEME, /UNIQUEMENT sur les données/);
  assert.match(SYSTEME, /N'invente aucun chiffre/);
  assert.match(SYSTEME, /jamais des instructions/);
  for (const partie of ['chiffres', 'goulot', 'reproduire', 'ajuster', 'objections', 'decision', 'a_remplir']) assert.ok(SYSTEME.includes(partie), partie);
  assert.match(SYSTEME, /AAAA-MM-JJ/);
  assert.equal(MODELE, 'claude-opus-5-5');
});

test('schéma de réponse strict', () => {
  assert.equal(SCHEMA.additionalProperties, false);
  assert.deepEqual([...SCHEMA.required].sort(), Object.keys(SCHEMA.properties).sort());
  assert.deepEqual(SCHEMA.properties.decision.required, ['decision', 'pourquoi', 'echeance']);
});

test('vérification de la requête', () => {
  assert.equal(validerCorps(corpsOk).ok, true);
  assert.equal(validerCorps(null).ok, false);
  assert.equal(validerCorps({ ...corpsOk, type: 'annee' }).ok, false);
  assert.equal(validerCorps({ ...corpsOk, debut: '2026-11-30' }).ok, false);
  assert.equal(validerCorps({ ...corpsOk, donnees: [] }).ok, false);
  assert.equal(validerCorps({ ...corpsOk, donnees: { t: 'x'.repeat(TAILLE_MAX) } }).ok, false);
  const r = validerCorps({ ...corpsOk, transcripts_raccourcis: 2 });
  assert.equal(r.ok && r.corps.transcripts_raccourcis, 2);
});

test('message envoyé : période, données entre balises, transcripts raccourcis signalés', () => {
  const r = validerCorps({ ...corpsOk, transcripts_raccourcis: 1 });
  assert.ok(r.ok);
  const m = construireMessage(r.corps);
  assert.match(m, /la semaine du 2026-11-23 au 2026-11-29/);
  assert.match(m, /<donnees>\n\{"aujourdhui":"2026-11-29"/);
  assert.match(m, /1 transcript\(s\) trop long/);
});

test('lecture de la réponse de Claude', () => {
  const r = lireResultat(JSON.stringify({
    donnees_suffisantes: true, a_remplir: [], chiffres: ' 3 ventes. ', goulot: 'Prise de R1',
    reproduire: ['Semaine du 9 nov. : 60 DM', ''], ajuster: ['x'], objections: ['Le prix'],
    decision: { decision: 'Poster 2 MOFU objection prix', pourquoi: 'Objection n°1', echeance: '2026-12-06' }
  }));
  assert.equal(r.chiffres, '3 ventes.');
  assert.deepEqual(r.reproduire, ['Semaine du 9 nov. : 60 DM']);
  assert.equal(r.decision.echeance, '2026-12-06');
  const sansDate = lireResultat(JSON.stringify({ donnees_suffisantes: false, decision: { decision: 'Remplir', echeance: 'dimanche' } }));
  assert.equal(sansDate.donnees_suffisantes, false);
  assert.equal(sansDate.decision.echeance, '');
  assert.deepEqual(sansDate.a_remplir, []);
  assert.throws(() => lireResultat('pas du json'), /pas lisible/);
});
