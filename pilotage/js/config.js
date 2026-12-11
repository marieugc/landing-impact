// ─────────────────────────────────────────────────────────────
//  RÉGLAGES DU PILOTAGE
// ─────────────────────────────────────────────────────────────
// Même projet Supabase que l'app Booty Flow : tu te connectes avec ton compte coach.
// Tant que ces deux lignes sont vides, l'outil tourne en MODE DÉMO (vide, rangé dans ton navigateur).

export const SUPABASE_URL = 'https://ubenkqedyjrdeyetzzet.supabase.co';
// Clé publique (« publishable » sb_publishable_… ou « anon » eyJ…). Elle peut être visible :
// les données sont protégées par les règles de supabase/pilotage.sql (réservées au compte coach).
// Ne jamais mettre ici une clé « secret » ou « service_role », ni ta clé API Claude.
export const SUPABASE_ANON_KEY = 'sb_publishable_4IdY5QqBjknxKgKMOaAdJw_5J9VGJaR';

// Version affichée en bas de l'outil. À augmenter à chaque mise à jour, avec VERSION dans sw.js.
export const VERSION = '1';
