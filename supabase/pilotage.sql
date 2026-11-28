-- ─────────────────────────────────────────────────────────────
--  BOOTY FLOW — PILOTAGE (outil à part : dossier pilotage/)
--  Saisie du jour, journal d'appels, contenus, décisions, analyses par Claude, réglages.
--  À copier-coller en entier dans Supabase › SQL Editor › New query › Run.
--  À faire une seule fois, APRÈS schema.sql (il utilise la fonction est_coach()).
--  On peut le relancer sans risque : rien n'est effacé, tes réglages ne sont pas écrasés.
--
--  Tout est réservé au compte coach : les élèves et les visiteurs ne peuvent
--  ni lire ni modifier ces tables.
-- ─────────────────────────────────────────────────────────────

-- 1. Réglages (une seule ligne) : objectif de CA, prix de l'offre, capacité d'une setter
create table if not exists public.pilotage_reglages (
  id int primary key default 1 check (id = 1),
  objectif_ca numeric not null default 15000 check (objectif_ca >= 0),
  prix_offre numeric not null default 1800 check (prix_offre > 0),
  capacite_setter int not null default 40 check (capacite_setter > 0),
  semaines_reference int not null default 12 check (semaines_reference between 1 and 52),
  cibles jsonb not null default '{}'::jsonb, -- taux cibles facultatifs, ex. {"r1": 0.05, "ventes": 0.4}
  updated_at timestamptz not null default now()
);
insert into public.pilotage_reglages (id) values (1) on conflict (id) do nothing;

-- 2. Saisie du jour (une ligne par jour)
create table if not exists public.pilotage_jours (
  date date primary key,
  conversations int not null default 0 check (conversations >= 0),
  qualifiees int not null default 0 check (qualifiees >= 0),
  relances int not null default 0 check (relances >= 0),
  mots_cles int not null default 0 check (mots_cles >= 0),
  abonnes int not null default 0, -- peut être négatif (désabonnements)
  contenus int not null default 0 check (contenus >= 0),
  updated_at timestamptz not null default now()
);

-- 3. Contenus
create table if not exists public.pilotage_contenus (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  lien text check (lien is null or char_length(lien) <= 1000),
  type text check (type in ('tofu', 'mofu_croyance', 'mofu_actionnable', 'mofu_objection', 'bofu', 'connexion', 'story_sequence')),
  format text check (format in ('face_camera', 'carrousel', 's12', 's7', 'story')),
  sujet text check (sujet is null or char_length(sujet) <= 1000),
  mot_cle text check (mot_cle is null or char_length(mot_cle) <= 100),
  vues int check (vues >= 0),
  abonnes int,
  commentaires int check (commentaires >= 0),
  dm int check (dm >= 0),
  r1_manuel int check (r1_manuel >= 0), -- utilisé seulement tant qu'aucun appel n'est relié au contenu
  enregistrements int check (enregistrements >= 0),
  partages int check (partages >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists pilotage_contenus_date on public.pilotage_contenus (date desc);

-- 4. Journal d'appels (une fiche par R1 ou R2)
create table if not exists public.pilotage_appels (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  prenom text not null check (char_length(prenom) between 1 and 100),
  type text not null default 'R1' check (type in ('R1', 'R2')),
  source text check (source in ('mot_cle', 'story', 'dm_setter', 'dm_moi', 'recommandation', 'autre')),
  contenu_id uuid references public.pilotage_contenus on delete set null,
  contenu_libre text check (contenu_libre is null or char_length(contenu_libre) <= 500),
  presente boolean,
  resultat text check (resultat in ('signee', 'r2_pose', 'a_relancer', 'pas_interessee', 'pas_venue')),
  montant numeric check (montant >= 0),
  problematique text check (problematique is null or char_length(problematique) <= 5000),
  objection text check (objection is null or char_length(objection) <= 500),
  lien_enregistrement text check (lien_enregistrement is null or char_length(lien_enregistrement) <= 1000),
  transcript text check (transcript is null or char_length(transcript) <= 400000),
  appris text check (appris is null or char_length(appris) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists pilotage_appels_date on public.pilotage_appels (date desc);
create index if not exists pilotage_appels_contenu on public.pilotage_appels (contenu_id) where contenu_id is not null;
create index if not exists pilotage_appels_source on public.pilotage_appels (source);

-- 5. Analyses par Claude (écrites par la fonction analyse-pilotage, lues dans l'historique)
create table if not exists public.pilotage_analyses (
  id uuid primary key default gen_random_uuid(),
  periode text not null check (periode in ('semaine', 'mois')),
  debut date not null,
  fin date not null,
  resultat jsonb not null,
  modele text,
  transcripts_raccourcis int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists pilotage_analyses_date on public.pilotage_analyses (created_at desc);

-- 6. Décisions
create table if not exists public.pilotage_decisions (
  id uuid primary key default gen_random_uuid(),
  decision text not null check (char_length(decision) between 1 and 500),
  pourquoi text check (pourquoi is null or char_length(pourquoi) <= 3000),
  echeance date,
  statut text not null default 'a_faire' check (statut in ('a_faire', 'en_cours', 'faite', 'abandonnee')),
  resultat text check (resultat is null or char_length(resultat) <= 3000), -- ce que ça a donné
  analyse_id uuid references public.pilotage_analyses on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists pilotage_decisions_statut on public.pilotage_decisions (statut, echeance);

-- Décision de départ
insert into public.pilotage_decisions (decision, pourquoi, statut)
select 'Recruter une setter', 'Pour tenir le volume de conversations nécessaire à 9 ventes par mois.', 'a_faire'
where not exists (select 1 from public.pilotage_decisions where decision = 'Recruter une setter');

-- ─── Sécurité : tout est réservé au compte coach ───
do $$
declare t text;
begin
  foreach t in array array['pilotage_reglages', 'pilotage_jours', 'pilotage_contenus', 'pilotage_appels', 'pilotage_analyses', 'pilotage_decisions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "pilotage coach" on public.%I', t);
    execute format('create policy "pilotage coach" on public.%I for all to authenticated using (public.est_coach()) with check (public.est_coach())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
