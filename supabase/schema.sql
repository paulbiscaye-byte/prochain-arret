-- Classement entre amis (docs/architecture.md, Classement entre amis).
--
-- À coller une seule fois dans Supabase : SQL Editor → New query → coller tout ce fichier →
-- Run. Le relancer ne casse rien (tout est « if not exists » ou « or replace ») ; mais une
-- contrainte de table changée dans ce fichier n'est pas appliquée à une table qui existe déjà.
--
-- Risque accepté (docs/architecture.md, Triche) : rien ne limite le nombre d'appels anonymes
-- à create_group et group_exists.
--
-- Sécurité : la clé publique (anon) de l'appli ne peut qu'ajouter des scores dans un groupe
-- qui existe, et appeler les trois fonctions ci-dessous. Elle ne lit aucune table
-- directement, ne modifie et ne supprime rien.

-- Groupes d'amis : un code de 6 caractères, sans I, L, O, 0 ni 1 (qu'on confond).
create table if not exists public.groups (
  code text primary key check (code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);

-- Scores : une ligne par partie terminée par un joueur d'un groupe.
create table if not exists public.scores (
  id uuid primary key,
  group_code text not null references public.groups (code),
  pseudo text not null check (char_length(pseudo) between 1 and 20 and pseudo = btrim(pseudo)),
  device_id uuid not null,
  game text not null check (game ~ '^[a-z-]{1,32}$'),
  variant text not null check (variant ~ '^[A-Za-z0-9-]{1,32}$'),
  score numeric(6, 1) not null check (score >= 0 and score <= 1000),
  duration_ms integer not null check (duration_ms > 0 and duration_ms <= 86400000),
  created_at timestamptz not null default now()
);

create index if not exists scores_group_created on public.scores (group_code, created_at desc);

alter table public.groups enable row level security;
alter table public.scores enable row level security;

-- Aucun droit direct, sauf l'ajout d'un score.
revoke all on public.groups from anon, authenticated;
revoke all on public.scores from anon, authenticated;
grant insert on public.scores to anon, authenticated;

-- Le groupe existe-t-il ? (lecture de `groups` sans droit de lecture sur la table)
create or replace function public.group_exists(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.groups where code = p_code);
$$;

-- Ajout d'un score : seulement dans un groupe qui existe, et une partie récente (heure
-- donnée par le téléphone, à 5 minutes près, de moins de 30 jours).
drop policy if exists scores_insert on public.scores;
create policy scores_insert on public.scores
  for insert to anon, authenticated
  with check (
    public.group_exists(group_code)
    and created_at <= now() + interval '5 minutes'
    and created_at >= now() - interval '30 days'
  );

-- Crée un groupe avec un code libre tiré au hasard, et le rend.
create or replace function public.create_group()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea;
  new_code text;
begin
  loop
    -- Hasard sûr : les octets d'un UUID v4 (gen_random_uuid), pas random(). Le code est la
    -- seule clé d'un groupe.
    bytes := uuid_send(gen_random_uuid());
    select string_agg(substr(alphabet, 1 + get_byte(bytes, i) % length(alphabet), 1), '')
      into new_code
      from generate_series(0, 5) as i;
    begin
      insert into public.groups (code) values (new_code);
      return new_code;
    exception when unique_violation then
      -- Code déjà pris : on en tire un autre.
    end;
  end loop;
end;
$$;

-- Les scores d'un groupe : il faut en connaître le code. Le téléphone de chaque joueur n'y
-- figure que par l'empreinte SHA-256 de son identifiant (`player`) : on reconnaît « Toi » en
-- calculant la sienne, sans pouvoir envoyer des scores au nom d'un autre. Au plus 5000 scores,
-- les plus récents (T6.2 : filtrer par jeu ou agréger si un groupe en a davantage).
drop function if exists public.group_scores(text);
create or replace function public.group_scores(p_code text)
returns table (
  pseudo text,
  player text,
  game text,
  variant text,
  score numeric,
  duration_ms integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.pseudo,
         encode(sha256(convert_to(s.device_id::text, 'UTF8')), 'hex'),
         s.game, s.variant, s.score, s.duration_ms, s.created_at
    from public.scores s
   where s.group_code = p_code
   order by s.created_at desc
   limit 5000;
$$;

revoke all on function public.group_exists(text) from public;
revoke all on function public.create_group() from public;
revoke all on function public.group_scores(text) from public;
grant execute on function public.group_exists(text) to anon, authenticated;
grant execute on function public.create_group() to anon, authenticated;
grant execute on function public.group_scores(text) to anon, authenticated;
