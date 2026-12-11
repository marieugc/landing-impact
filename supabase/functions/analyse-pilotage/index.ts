// Fonction Supabase « analyse-pilotage » : bouton « Analyse ma semaine / mon mois » de l'outil Pilotage (dossier pilotage/).
// 1. Vérifie que la personne connectée est bien la coach (sinon : refus).
// 2. Envoie les données de la période à Claude (API Anthropic) avec la consigne de prompt.ts.
// 3. Enregistre l'analyse dans la table pilotage_analyses (historique) et la renvoie à l'app.
//
// Secret à créer dans Supabase (Edge Functions › Secrets) : ANTHROPIC_API_KEY (ta clé API Claude).
// Elle n'est JAMAIS dans le code de l'app. SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
// Garder « Verify JWT » ACTIVÉ pour cette fonction.
import Anthropic from 'npm:@anthropic-ai/sdk@^1.14.0';
import { SYSTEME, SCHEMA, MODELE, construireMessage, validerCorps, lireResultat } from './prompt.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const CLE_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const repondre = (status: number, corps: unknown) => Response.json(corps, { status, headers: CORS });
const erreur = (status: number, message: string) => repondre(status, { erreur: message });

async function rest(chemin: string, options: RequestInit = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${chemin}`, {
    ...options,
    headers: { apikey: CLE_SERVICE, Authorization: `Bearer ${CLE_SERVICE}`, 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  if (!r.ok) throw new Error(`${chemin} : ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

// La personne connectée est-elle la coach ? (jeton de connexion envoyé par l'app)
async function estCoach(req: Request) {
  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jeton) return false;
  const r = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: CLE_SERVICE, Authorization: `Bearer ${jeton}` } });
  if (!r.ok) return false;
  const { id } = await r.json();
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return false;
  const [profil] = await rest(`profiles?id=eq.${id}&select=role`) as { role: string }[];
  return profil?.role === 'coach';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return erreur(405, 'Méthode non autorisée.');

  try {
    if (!(await estCoach(req))) return erreur(403, "Accès réservé au compte coach.");
  } catch (e) {
    return erreur(500, `Impossible de vérifier ton compte : ${(e as Error).message}`);
  }

  const cle = Deno.env.get('ANTHROPIC_API_KEY');
  if (!cle) return erreur(500, "La clé API Claude n'est pas configurée : ajoute le secret ANTHROPIC_API_KEY dans Supabase › Edge Functions › Secrets.");

  const lecture = validerCorps(await req.json().catch(() => null));
  if (!lecture.ok) return erreur(400, lecture.erreur);
  const corps = lecture.corps;

  const claude = new Anthropic({ apiKey: cle, maxRetries: 2 });
  let message;
  try {
    // Streaming : évite les coupures sur les longues analyses. Si Claude décline par sécurité,
    // le serveur relance automatiquement sur un autre modèle (fallbacks « default »).
    const flux = claude.beta.messages.stream({
      model: MODELE,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEME,
      messages: [{ role: 'user', content: construireMessage(corps) }]
    });
    message = await flux.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return erreur(502, 'La clé API Claude est refusée : vérifie le secret ANTHROPIC_API_KEY.');
    if (e instanceof Anthropic.PermissionDeniedError) return erreur(502, "Ta clé API Claude n'a pas accès à ce modèle.");
    if (e instanceof Anthropic.RateLimitError) return erreur(429, 'Claude reçoit trop de demandes : réessaie dans une minute.');
    if (e instanceof Anthropic.BadRequestError && /credit|billing|balance/i.test(e.message)) return erreur(402, "Ton compte API Claude n'a plus de crédit (console.anthropic.com › Billing).");
    if (e instanceof Anthropic.APIError) return erreur(502, `Claude n'a pas pu répondre (${e.status ?? 'réseau'}) : réessaie dans quelques minutes.`);
    return erreur(502, `Claude n'a pas pu répondre : ${(e as Error).message}`);
  }

  if (message.stop_reason === 'refusal') return erreur(502, "Claude a refusé d'analyser ces données. Retire le transcript en cause et relance.");
  if (message.stop_reason === 'max_tokens') return erreur(502, "La réponse de Claude a été coupée. Relance l'analyse.");
  const texte = message.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('');

  let resultat;
  try {
    resultat = lireResultat(texte);
  } catch (e) {
    return erreur(502, (e as Error).message);
  }

  try {
    const [ligne] = await rest('pilotage_analyses', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        periode: corps.type, debut: corps.debut, fin: corps.fin, resultat,
        modele: message.model, transcripts_raccourcis: corps.transcripts_raccourcis ?? 0
      })
    });
    return repondre(200, ligne);
  } catch (e) {
    return erreur(500, `Analyse faite mais pas enregistrée (as-tu lancé supabase/pilotage.sql ?) : ${(e as Error).message}`);
  }
});
