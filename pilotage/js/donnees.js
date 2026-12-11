// PILOTAGE — données (saisies du jour, appels, contenus, décisions, analyses, réglages).
// - MODE DÉMO : rangées dans le navigateur, et VIDES au départ (aucune donnée inventée),
//   sauf la décision « Recruter une setter », comme dans supabase/pilotage.sql.
// - MODE RÉEL : tables de supabase/pilotage.sql, réservées au compte coach.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { REGLAGES_DEFAUT } from './calcul.js';

export const MODE = SUPABASE_URL && SUPABASE_ANON_KEY ? 'supabase' : 'demo';
let sb = null;
async function client() {
  if (!sb) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return sb;
}

// Connexion avec le compte coach de l'app Booty Flow (même projet Supabase)
export const compte = MODE === 'supabase' ? {
  async session() {
    const { data } = await (await client()).auth.getSession();
    return data.session ? { email: data.session.user.email } : null;
  },
  async connexion(email, mdp) {
    const { error } = await (await client()).auth.signInWithPassword({ email: email.trim(), password: mdp });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Adresse ou mot de passe incorrect.' : error.message);
  },
  async deconnexion() { await (await client()).auth.signOut(); },
  async estCoach() {
    const { data, error } = await (await client()).rpc('est_coach');
    if (error) throw new Error(error.message);
    return data === true;
  }
} : {
  async session() { return { email: 'démo' }; },
  async connexion() {},
  async deconnexion() {},
  async estCoach() { return true; }
};

const CLE_DEMO = 'bootyflow-pilotage-demo-v1';
const id = () => Math.random().toString(36).slice(2, 10);
const maintenant = () => new Date().toISOString();

function lire() {
  try {
    const brut = localStorage.getItem(CLE_DEMO);
    if (brut) return JSON.parse(brut);
  } catch (e) { /* stockage indisponible */ }
  return {
    reglages: { ...REGLAGES_DEFAUT }, jours: [], appels: [], contenus: [], analyses: [],
    decisions: [{ id: id(), decision: 'Recruter une setter', pourquoi: '', echeance: null, statut: 'a_faire', resultat: '', created_at: maintenant() }]
  };
}
function ecrire(d) {
  try { localStorage.setItem(CLE_DEMO, JSON.stringify(d)); } catch (e) { /* ignore */ }
}
function modifier(liste, cle, patch) {
  const d = lire();
  const ligne = d[liste].find((x) => x.id === cle);
  if (ligne) Object.assign(ligne, patch, { updated_at: maintenant() });
  else d[liste].push({ id: id(), created_at: maintenant(), ...patch });
  ecrire(d);
}
const parDate = (a, b) => b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at));

const demo = {
  async getReglages() { return { ...REGLAGES_DEFAUT, ...lire().reglages }; },
  async saveReglages(patch) { const d = lire(); d.reglages = { ...d.reglages, ...patch }; ecrire(d); },
  async listJours() { return lire().jours; },
  async saveJour(date, valeurs) {
    const d = lire();
    const j = d.jours.find((x) => x.date === date);
    if (j) Object.assign(j, valeurs);
    else d.jours.push({ date, ...valeurs });
    ecrire(d);
  },
  async listAppels() { return lire().appels.sort(parDate); },
  async saveAppel(cle, data) { modifier('appels', cle, data); },
  async deleteAppel(cle) { const d = lire(); d.appels = d.appels.filter((x) => x.id !== cle); ecrire(d); },
  async importerAppels(lignes) { const d = lire(); d.appels.push(...lignes.map((l) => ({ id: id(), created_at: maintenant(), ...l }))); ecrire(d); },
  async listContenus() { return lire().contenus.sort(parDate); },
  async saveContenu(cle, data) { modifier('contenus', cle, data); },
  async deleteContenu(cle) {
    const d = lire();
    d.contenus = d.contenus.filter((x) => x.id !== cle);
    d.appels.forEach((a) => { if (a.contenu_id === cle) a.contenu_id = null; });
    ecrire(d);
  },
  async importerContenus(lignes) { const d = lire(); d.contenus.push(...lignes.map((l) => ({ id: id(), created_at: maintenant(), ...l }))); ecrire(d); },
  async listDecisions() { return lire().decisions.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))); },
  async saveDecision(cle, data) { modifier('decisions', cle, data); },
  async deleteDecision(cle) { const d = lire(); d.decisions = d.decisions.filter((x) => x.id !== cle); ecrire(d); },
  async listAnalyses() { return lire().analyses.sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async analyser() {
    throw new Error("En démo, l'analyse par Claude n'est pas disponible : elle fonctionne une fois l'outil branché à Supabase et la fonction analyse-pilotage déployée (voir pilotage/README.md).");
  }
};

// ───────────── Supabase ─────────────
function verifier({ data, error }) {
  if (error) {
    if (/pilotage_\w+/.test(error.message) && /(does not exist|schema cache|not find)/i.test(error.message)) {
      throw new Error('Les tables du Pilotage ne sont pas encore créées : lance supabase/pilotage.sql dans Supabase › SQL Editor.');
    }
    throw new Error(error.message);
  }
  return data;
}
const table = async (nom) => (await client()).from(nom);

const reel = {
  async getReglages() {
    const r = verifier(await (await table('pilotage_reglages')).select('*').eq('id', 1).maybeSingle());
    return { ...REGLAGES_DEFAUT, ...(r || {}), cibles: r?.cibles || {} };
  },
  async saveReglages(patch) {
    verifier(await (await table('pilotage_reglages')).upsert({ id: 1, ...patch, updated_at: maintenant() }));
  },
  async listJours() { return verifier(await (await table('pilotage_jours')).select('*').order('date')); },
  async saveJour(date, valeurs) {
    verifier(await (await table('pilotage_jours')).upsert({ date, ...valeurs, updated_at: maintenant() }));
  },
  async listAppels() {
    return verifier(await (await table('pilotage_appels')).select('*').order('date', { ascending: false }).order('created_at', { ascending: false }));
  },
  async saveAppel(cle, data) {
    const t = await table('pilotage_appels');
    verifier(await (cle ? t.update({ ...data, updated_at: maintenant() }).eq('id', cle) : t.insert(data)));
  },
  async deleteAppel(cle) { verifier(await (await table('pilotage_appels')).delete().eq('id', cle)); },
  async importerAppels(lignes) {
    for (let i = 0; i < lignes.length; i += 200) verifier(await (await table('pilotage_appels')).insert(lignes.slice(i, i + 200)));
  },
  async listContenus() {
    return verifier(await (await table('pilotage_contenus')).select('*').order('date', { ascending: false }).order('created_at', { ascending: false }));
  },
  async saveContenu(cle, data) {
    const t = await table('pilotage_contenus');
    verifier(await (cle ? t.update({ ...data, updated_at: maintenant() }).eq('id', cle) : t.insert(data)));
  },
  async deleteContenu(cle) { verifier(await (await table('pilotage_contenus')).delete().eq('id', cle)); },
  async importerContenus(lignes) {
    for (let i = 0; i < lignes.length; i += 200) verifier(await (await table('pilotage_contenus')).insert(lignes.slice(i, i + 200)));
  },
  async listDecisions() { return verifier(await (await table('pilotage_decisions')).select('*').order('created_at', { ascending: false })); },
  async saveDecision(cle, data) {
    const t = await table('pilotage_decisions');
    verifier(await (cle ? t.update({ ...data, updated_at: maintenant() }).eq('id', cle) : t.insert(data)));
  },
  async deleteDecision(cle) { verifier(await (await table('pilotage_decisions')).delete().eq('id', cle)); },
  async listAnalyses() { return verifier(await (await table('pilotage_analyses')).select('*').order('created_at', { ascending: false }).limit(60)); },
  // Appelle la fonction Supabase analyse-pilotage : la clé API Claude reste dans les secrets Supabase
  async analyser(corps) {
    const { data, error } = await (await client()).functions.invoke('analyse-pilotage', { body: corps });
    if (error) {
      let message = error.message;
      try { message = (await error.context?.json())?.erreur || message; } catch (e) { /* réponse sans JSON */ }
      if (/Failed to send|not found|404/i.test(message)) message = "La fonction analyse-pilotage ne répond pas : vérifie qu'elle est bien déployée dans Supabase (voir pilotage/README.md).";
      throw new Error(message);
    }
    return data;
  }
};

export const pilotage = MODE === 'supabase' ? reel : demo;
