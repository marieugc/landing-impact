-- ─────────────────────────────────────────────────────────────
--  DATE D'ENTRÉE EN COACHING : la jauge « Semaine X sur Y » de
--  l'accueil des élèves avance toute seule chaque semaine.
--  À exécuter UNE FOIS dans Supabase › SQL Editor › Run.
--  Ensuite, pour une nouvelle élève : fiche de l'élève › « Entrée
--  en coaching » et « Durée », puis Enregistrer. Plus rien à faire.
-- ─────────────────────────────────────────────────────────────

alter table public.profiles add column if not exists debut_coaching date;

-- Dates d'entrée des élèves actuelles (3 mois = 13 semaines, 6 mois = 26 semaines).
-- Chaque ligne est reliée à l'élève par son prénom (accents et majuscules ignorés).
-- Les deux Audrey sont distinguées par la case « Compétitrice » de leur fiche.
create temporary table entrees (prenom text, competitrice boolean, debut date, semaines int);
insert into entrees values
  ('alma',       null,  '2026-09-08', 26),
  ('anais',      null,  '2026-11-04', 26),
  ('audrey',     true,  '2026-10-02', 26),
  ('audrey',     false, '2026-06-21', 26),
  ('camille',    null,  '2026-07-12', 26),
  ('cassandra',  null,  '2026-09-01', 13),
  ('clarisse',   null,  '2026-11-11', 26),
  ('elodie',     null,  '2026-09-09', 26),
  ('elsa',       null,  '2026-09-26', 13),
  ('fanny',      null,  '2026-11-12', 26),
  ('gaelle',     null,  '2026-09-18', 26),
  ('ghislaine',  null,  '2026-09-15', 26),
  ('jade',       null,  '2026-08-19', 26),
  ('julie',      null,  '2026-07-14', 26),
  ('khadija',    null,  '2026-10-28', 13),
  ('laurenza',   null,  '2026-09-28', 13),
  ('lyvie',      null,  '2026-11-25', 26),
  ('manon',      null,  '2026-09-09', 13),
  ('marine',     null,  '2026-10-22', 26),
  ('miranda',    null,  '2026-08-11', 26),
  ('naima',      null,  '2026-11-11', 26),
  ('shannon',    null,  '2026-11-01', 26),
  ('stephanie',  null,  '2026-09-27', 26);

create temporary table correspondances as
select en.prenom as dans_la_liste, en.competitrice as liste_compet, en.debut, en.semaines, p.id, p.prenom as dans_l_app
from entrees en
left join public.profiles p
  on p.role = 'eleve' and coalesce(p.formule, 'personnalise') <> 'app'
 and split_part(lower(translate(trim(p.prenom), 'ÀÂÄÉÈÊËÎÏÔÖÙÛÜÇàâäéèêëîïôöùûüç', 'AAAEEEEIIOOUUUCaaaeeeeiioouuuc')), ' ', 1) = en.prenom
 and (en.competitrice is null or p.competitrice = en.competitrice);

-- Mise à jour uniquement quand le prénom désigne une seule élève (aucun risque de se tromper de fiche)
update public.profiles p
set debut_coaching = c.debut, semaines_total = c.semaines
from correspondances c
where c.id = p.id
  and (select count(*) from correspondances c2
       where c2.dans_la_liste = c.dans_la_liste and c2.liste_compet is not distinct from c.liste_compet and c2.id is not null) = 1;

-- Résultat : « OK » pour chaque élève mise à jour. Sinon, la ligne dit quoi faire
-- (renseigner la date à la main dans sa fiche : Entrée en coaching + Durée).
select * from (
select c.dans_la_liste as eleve, c.dans_l_app, c.debut as entree, c.semaines,
  case
    when c.id is null then 'INTROUVABLE : prénom différent dans l''app, à saisir dans sa fiche'
    when (select count(*) from correspondances c2 where c2.dans_la_liste = c.dans_la_liste
          and c2.liste_compet is not distinct from c.liste_compet and c2.id is not null) > 1
      then 'PLUSIEURS FICHES avec ce prénom : à saisir dans sa fiche'
    else 'OK'
  end as resultat
from correspondances c
) r
order by resultat = 'OK', eleve;
