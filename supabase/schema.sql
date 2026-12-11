-- ─────────────────────────────────────────────────────────────
--  BOOTY FLOW — base de données
--  À copier-coller en entier dans Supabase › SQL Editor › New query › Run
--  (étape 3 du GUIDE.md). Tu ne le fais qu'une seule fois.
-- ─────────────────────────────────────────────────────────────

-- 1. Profils (une ligne par personne inscrite : élève ou coach)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  prenom text,
  role text not null default 'eleve' check (role in ('eleve', 'coach')),
  objectif text,
  semaine int not null default 1,
  semaines_total int not null default 12,
  debut_coaching date, -- date d'entrée en coaching : la semaine affichée se calcule toute seule
  competitrice boolean not null default false,
  message_coach text,
  prochain_bilan date,
  created_at timestamptz not null default now()
);

-- Crée automatiquement le profil quand une élève s'inscrit
create or replace function public.creer_profil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, prenom)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'prenom', split_part(new.email, '@', 1)));
  return new;
end $$;

drop trigger if exists quand_inscription on auth.users;
create trigger quand_inscription after insert on auth.users
  for each row execute function public.creer_profil();

-- Petite fonction pour savoir si la personne connectée est la coach
create or replace function public.est_coach()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'coach');
$$;

-- 2. Plan nutrition (un par élève)
create table if not exists public.nutrition (
  eleve_id uuid primary key references public.profiles on delete cascade,
  type_jour text default 'Jour entraînement',
  kcal int,
  proteines int,
  glucides int,
  lipides int,
  repas jsonb not null default '[]',
  ajustement text,
  ajustement_date date,
  pdf_chemin text,
  updated_at timestamptz not null default now()
);

-- 3. Vidéos envoyées (mouvement ou posing)
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null default auth.uid() references public.profiles on delete cascade,
  type text not null default 'mouvement' check (type in ('mouvement', 'posing')),
  exercice text not null,
  chemin text,
  statut text not null default 'a_corriger' check (statut in ('a_corriger', 'corrige')),
  retour text,
  retour_chemin text,
  corrige_le timestamptz,
  created_at timestamptz not null default now()
);

-- Vidéo de correction de la coach (ajoutée après la première version)
alter table public.videos add column if not exists retour_chemin text;
-- Vocal de correction de la coach (mouvement et posing)
alter table public.videos add column if not exists retour_audio text;
alter table public.videos add column if not exists retour_audio_duree int;
-- Photos jointes : par l'élève avec sa vidéo, par la coach avec sa correction
alter table public.videos add column if not exists photos jsonb not null default '[]';
alter table public.videos add column if not exists retour_photos jsonb not null default '[]';
-- Vidéos envoyées par la coach (ex. démonstration de posing), sans correction à faire
alter table public.videos add column if not exists de_coach boolean not null default false;
-- Vidéo de la coach partagée par lien (YouTube non répertoriée…) quand le fichier est trop lourd
alter table public.videos add column if not exists retour_lien text;

-- 4. Bilans hebdomadaires
create table if not exists public.bilans (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null default auth.uid() references public.profiles on delete cascade,
  date date not null default current_date,
  poids numeric,
  taille numeric,
  hanches numeric,
  cuisse numeric,
  ressenti text,
  photo_face text,
  photo_profil text,
  photo_dos text,
  lu boolean not null default false,
  created_at timestamptz not null default now()
);
-- Retour de la coach sur le bilan : texte, vocal et photos (avant / après…)
alter table public.bilans add column if not exists retour text;
alter table public.bilans add column if not exists retour_audio text;
alter table public.bilans add column if not exists retour_audio_duree int;
alter table public.bilans add column if not exists retour_photos jsonb not null default '[]';
alter table public.bilans add column if not exists retour_le timestamptz;
-- État de la semaine noté par l'élève (curseurs de 1 à 10)
alter table public.bilans add column if not exists difficulte smallint check (difficulte between 1 and 10);
alter table public.bilans add column if not exists energie smallint check (energie between 1 and 10);
alter table public.bilans add column if not exists recuperation smallint check (recuperation between 1 and 10);
alter table public.bilans add column if not exists sommeil smallint check (sommeil between 1 and 10);
alter table public.bilans add column if not exists motivation smallint check (motivation between 1 and 10);

-- 5. Compétition (pour les compétitrices)
create table if not exists public.competitions (
  eleve_id uuid primary key references public.profiles on delete cascade,
  nom text,
  categorie text,
  date_compet date,
  ville text,
  poses jsonb not null default '[]',
  checklist jsonb not null default '[]'
);

-- 6. Suivi des charges (musculation)
create table if not exists public.charges (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null default auth.uid() references public.profiles on delete cascade,
  exercice text not null,
  date date not null default current_date,
  poids numeric not null,
  series int,
  reps int,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists charges_eleve_exercice on public.charges (eleve_id, exercice, date);

-- 7. Messagerie élève ↔ coach (texte et vocaux)
-- Une conversation par élève : eleve_id identifie la conversation.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references public.profiles on delete cascade,
  auteur_id uuid not null default auth.uid() references public.profiles on delete cascade,
  de_coach boolean not null default false,
  texte text,
  audio_chemin text,
  duree int,
  lu boolean not null default false,
  created_at timestamptz not null default now(),
  check (texte is not null or audio_chemin is not null)
);

-- Photos dans la messagerie : un message peut ne contenir que des photos
alter table public.messages add column if not exists photos jsonb not null default '[]';
alter table public.messages drop constraint if exists messages_check;
alter table public.messages add constraint messages_check
  check (texte is not null or audio_chemin is not null or jsonb_array_length(photos) > 0);
create index if not exists messages_conversation on public.messages (eleve_id, created_at);

-- 8. Vidéothèque : vidéos d'explication accessibles à toutes les élèves
create table if not exists public.bibliotheque (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  categorie text not null default 'Autre',
  description text,
  chemin text,          -- vidéo envoyée dans l'app
  lien text,            -- ou lien YouTube / Vimeo
  created_at timestamptz not null default now(),
  check (chemin is not null or lien is not null)
);
-- Date à laquelle chaque élève a ouvert la vidéothèque pour la dernière fois
-- (les vidéos ajoutées après sont signalées comme « Nouveau »)
alter table public.profiles add column if not exists biblio_vue_le timestamptz;

-- 9. Programmes d'entraînement (training) déposés par la coach pour chaque élève
create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references public.profiles on delete cascade,
  titre text not null,
  description text,
  chemin text,          -- fichier (PDF, image, Excel…) rangé dans le dossier de l'élève
  nom_fichier text,
  lien text,            -- ou lien Google Drive / Sheets…
  created_at timestamptz not null default now(),
  check (chemin is not null or lien is not null or description is not null)
);
create index if not exists programmes_eleve on public.programmes (eleve_id, created_at);

-- ─── Sécurité : chaque élève ne voit QUE ses données, la coach voit tout ───
alter table public.profiles enable row level security;
alter table public.nutrition enable row level security;
alter table public.videos enable row level security;
alter table public.bilans enable row level security;
alter table public.competitions enable row level security;
alter table public.charges enable row level security;
alter table public.messages enable row level security;
alter table public.bibliotheque enable row level security;
alter table public.programmes enable row level security;

drop policy if exists "profil lecture" on public.profiles;
create policy "profil lecture" on public.profiles for select using (id = auth.uid() or public.est_coach());
drop policy if exists "profil modif coach" on public.profiles;
create policy "profil modif coach" on public.profiles for update using (public.est_coach());

drop policy if exists "nutrition lecture" on public.nutrition;
create policy "nutrition lecture" on public.nutrition for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "nutrition coach" on public.nutrition;
create policy "nutrition coach" on public.nutrition for all using (public.est_coach()) with check (public.est_coach());

drop policy if exists "videos lecture" on public.videos;
create policy "videos lecture" on public.videos for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "videos envoi" on public.videos;
create policy "videos envoi" on public.videos for insert with check (eleve_id = auth.uid() and statut = 'a_corriger' and de_coach = false);
drop policy if exists "videos envoi coach" on public.videos;
create policy "videos envoi coach" on public.videos for insert with check (public.est_coach() and de_coach = true);
drop policy if exists "videos suppression coach" on public.videos;
create policy "videos suppression coach" on public.videos for delete using (public.est_coach());
drop policy if exists "videos correction" on public.videos;
create policy "videos correction" on public.videos for update using (public.est_coach());

drop policy if exists "bilans lecture" on public.bilans;
create policy "bilans lecture" on public.bilans for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "bilans envoi" on public.bilans;
create policy "bilans envoi" on public.bilans for insert with check (eleve_id = auth.uid() and lu = false);
drop policy if exists "bilans coach" on public.bilans;
create policy "bilans coach" on public.bilans for update using (public.est_coach());

drop policy if exists "compet lecture" on public.competitions;
create policy "compet lecture" on public.competitions for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "compet coach" on public.competitions;
create policy "compet coach" on public.competitions for all using (public.est_coach()) with check (public.est_coach());
drop policy if exists "compet checklist eleve" on public.competitions;
create policy "compet checklist eleve" on public.competitions for update using (eleve_id = auth.uid());

drop policy if exists "charges lecture" on public.charges;
create policy "charges lecture" on public.charges for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "charges ajout" on public.charges;
create policy "charges ajout" on public.charges for insert with check (eleve_id = auth.uid());
drop policy if exists "charges suppression" on public.charges;
create policy "charges suppression" on public.charges for delete using (eleve_id = auth.uid());

drop policy if exists "messages lecture" on public.messages;
create policy "messages lecture" on public.messages for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "messages envoi" on public.messages;
create policy "messages envoi" on public.messages for insert with check (
  auteur_id = auth.uid() and lu = false and (
    (eleve_id = auth.uid() and de_coach = false) or (public.est_coach() and de_coach = true)
  )
);

-- Marque comme lus les messages reçus (sans permettre de modifier leur contenu)
create or replace function public.marquer_messages_lus(p_eleve uuid)
returns void language sql security definer set search_path = public as $$
  update public.messages set lu = true
  where eleve_id = p_eleve and lu = false
    and ((public.est_coach() and de_coach = false) or (p_eleve = auth.uid() and de_coach = true));
$$;

drop policy if exists "bibliotheque lecture" on public.bibliotheque;
create policy "bibliotheque lecture" on public.bibliotheque for select using (auth.uid() is not null);
drop policy if exists "bibliotheque coach" on public.bibliotheque;
create policy "bibliotheque coach" on public.bibliotheque for all using (public.est_coach()) with check (public.est_coach());

create or replace function public.marquer_bibliotheque_vue()
returns void language sql security definer set search_path = public as $$
  update public.profiles set biblio_vue_le = now() where id = auth.uid();
$$;

drop policy if exists "programmes lecture" on public.programmes;
create policy "programmes lecture" on public.programmes for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "programmes coach" on public.programmes;
create policy "programmes coach" on public.programmes for all using (public.est_coach()) with check (public.est_coach());

-- ─── Notifications sur le téléphone (rappels de bilan) ───
-- Un appareil = une ligne : l'adresse de notification donnée par le téléphone de l'élève
create table if not exists public.abonnements_push (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null default auth.uid() references public.profiles on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.abonnements_push enable row level security;
drop policy if exists "push lecture" on public.abonnements_push;
create policy "push lecture" on public.abonnements_push for select using (eleve_id = auth.uid() or public.est_coach());
drop policy if exists "push ajout" on public.abonnements_push;
create policy "push ajout" on public.abonnements_push for insert with check (eleve_id = auth.uid());
drop policy if exists "push maj" on public.abonnements_push;
create policy "push maj" on public.abonnements_push for update using (eleve_id = auth.uid()) with check (eleve_id = auth.uid());
drop policy if exists "push suppression" on public.abonnements_push;
create policy "push suppression" on public.abonnements_push for delete using (eleve_id = auth.uid());

-- ─── Stockage des vidéos, photos et PDF ───
insert into storage.buckets (id, name, public)
values ('medias', 'medias', false)
on conflict (id) do nothing;

-- Chaque élève range ses fichiers dans un dossier à son identifiant
drop policy if exists "medias envoi" on storage.objects;
create policy "medias envoi" on storage.objects for insert
  with check (bucket_id = 'medias' and ((storage.foldername(name))[1] = auth.uid()::text or public.est_coach()));
drop policy if exists "medias lecture" on storage.objects;
create policy "medias lecture" on storage.objects for select
  using (bucket_id = 'medias' and ((storage.foldername(name))[1] = auth.uid()::text or public.est_coach()));
-- Le dossier « bibliotheque » est lisible par toutes les élèves connectées
drop policy if exists "medias bibliotheque lecture" on storage.objects;
create policy "medias bibliotheque lecture" on storage.objects for select
  using (bucket_id = 'medias' and (storage.foldername(name))[1] = 'bibliotheque' and auth.uid() is not null);
drop policy if exists "medias suppression coach" on storage.objects;
create policy "medias suppression coach" on storage.objects for delete
  using (bucket_id = 'medias' and public.est_coach());
drop policy if exists "medias remplacement coach" on storage.objects;
create policy "medias remplacement coach" on storage.objects for update
  using (bucket_id = 'medias' and public.est_coach());

-- ─────────────────────────────────────────────────────────────
--  DERNIÈRE ÉTAPE (après avoir créé TON compte dans l'app) :
--  remplace l'adresse ci-dessous par la tienne, puis exécute
--  uniquement cette ligne pour devenir coach :
--
--  update public.profiles set role = 'coach' where email = 'ton-adresse@exemple.com';
-- ─────────────────────────────────────────────────────────────
