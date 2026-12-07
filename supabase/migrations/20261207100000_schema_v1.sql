-- ============================================================================
-- M0 slice ③ · Migration 0001 — Schema v1
-- Three data zones per docs/plan.md §4 (kept exactly):
--   Reference   — facts about fragrances, read-only to users
--   Derived/AI  — computed, always regenerable (fragrance_features now; embeddings are M6)
--   User        — subjective, owned by a user, RLS
-- Principles honored: provenance on every fact row (source_id + confidence),
-- missing ≠ zero (nullable columns + explicit 'unspecified'), controlled
-- vocabularies as their own tables, extensibility via an `extra jsonb` hatch.
--
-- Postponed tables (comment-only): FRAGRANCE_EMBEDDINGS (M6), AI_GENERATIONS (M6),
-- LAYERING_* (M7). Added when their milestone lands, same zones.
--
-- NOTE on vocabulary: the plan ERD calls the mid note layer "heart"; the
-- domain package (`@fde/domain`, the single shared source of truth) uses
-- "middle". We follow the DOMAIN here (see packages/domain/src/normalize.ts),
-- because feature vectors travel note positions as top|middle|base.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.concentration as enum ('EDT', 'EDP', 'parfum', 'extrait', 'cologne');
create type public.fragrance_status as enum ('active', 'pending', 'merged');
create type public.note_position as enum ('top', 'middle', 'base', 'unspecified');
create type public.accord_method as enum ('sourced', 'derived_from_notes', 'manual');
create type public.source_kind as enum ('manual', 'api', 'dataset', 'user_submission');
create type public.wardrobe_status as enum ('owned', 'sample', 'decant', 'tried', 'wishlist', 'sold');
create type public.submission_status as enum ('pending', 'approved', 'merged', 'rejected');

-- ===========================================================================
-- Reference zone
-- ===========================================================================

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.perfumers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind public.source_kind not null,
  license text,
  url text,
  retrieved_at timestamptz
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  -- hierarchy for partial matches (rose -> floral); null = top-level concept
  parent_id uuid references public.notes (id),
  category text
);

create table public.note_aliases (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes (id) on delete cascade,
  alias text not null unique
);

create table public.accords (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.note_accord_map (
  note_id uuid not null references public.notes (id) on delete cascade,
  accord_id uuid not null references public.accords (id) on delete cascade,
  weight real not null check (weight >= 0 and weight <= 1),
  primary key (note_id, accord_id)
);

create table public.fragrances (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references public.brands (id),
  name text not null,
  slug text not null unique,
  concentration public.concentration,
  release_year int,
  -- marketing label only — deliberately NOT a similarity feature
  marketed_gender text,
  primary_family_id uuid references public.families (id),
  description text,
  status public.fragrance_status not null default 'active',
  first_source_id uuid references public.sources (id),
  -- escape hatch for rarely-queried attributes
  extra jsonb not null default '{}'::jsonb
);

create table public.fragrance_notes (
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  note_id uuid not null references public.notes (id) on delete cascade,
  position public.note_position not null default 'unspecified',
  source_id uuid references public.sources (id),
  confidence real check (confidence >= 0 and confidence <= 1),
  primary key (fragrance_id, note_id, position, source_id)
);

create table public.fragrance_accords (
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  accord_id uuid not null references public.accords (id) on delete cascade,
  strength real check (strength >= 0 and strength <= 1),
  method public.accord_method not null default 'derived_from_notes',
  source_id uuid references public.sources (id),
  primary key (fragrance_id, accord_id, source_id)
);

create table public.fragrance_perfumers (
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  perfumer_id uuid not null references public.perfumers (id) on delete cascade,
  primary key (fragrance_id, perfumer_id)
);

-- ===========================================================================
-- Derived zone
-- ===========================================================================

create table public.fragrance_features (
  fragrance_id uuid primary key references public.fragrances (id) on delete cascade,
  vector jsonb,
  fresh_warm real check (fresh_warm >= -1 and fresh_warm <= 1),
  clean_sensual real check (clean_sensual >= -1 and clean_sensual <= 1),
  light_heavy real check (light_heavy >= -1 and light_heavy <= 1),
  completeness real check (completeness >= 0 and completeness <= 1),
  algo_version text
);

-- ===========================================================================
-- User zone (RLS added in migration 0003)
-- ===========================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  -- stamped by the DB from the caller's JWT — clients never send user_id
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  status public.wardrobe_status not null,
  acquired_on date,
  created_at timestamptz not null default now()
);

create table public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  worn_at timestamptz not null default now(),
  temp_c real,
  season text,
  occasion text,
  sprays int check (sprays >= 0),
  longevity_hours real check (longevity_hours >= 0),
  projection int check (projection >= 1 and projection <= 5),
  rating int check (rating >= 1 and rating <= 5),
  notes text,
  created_at timestamptz not null default now()
);

create table public.ratings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  score int not null check (score >= -2 and score <= 2), -- dislike..love
  perceived_tags text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, fragrance_id)
);

create table public.fragrance_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  base_notes text[] not null default '{}',
  submitted_accords text[] not null default '{}',
  status public.submission_status not null default 'pending',
  created_at timestamptz not null default now()
);

-- ===========================================================================
-- Indices for the hot query paths (filters over join tables, per §5)
-- ===========================================================================
create index fragrance_notes_fragrance_id_idx on public.fragrance_notes (fragrance_id);
create index fragrance_notes_note_id_idx on public.fragrance_notes (note_id);
create index fragrance_accords_fragrance_id_idx on public.fragrance_accords (fragrance_id);
create index fragrance_accords_accord_id_idx on public.fragrance_accords (accord_id);
create index wardrobe_items_user_id_idx on public.wardrobe_items (user_id);
create index wear_logs_user_id_idx on public.wear_logs (user_id);
create index wear_logs_fragrance_id_idx on public.wear_logs (fragrance_id);
create index ratings_user_id_idx on public.ratings (user_id);
create index ratings_fragrance_id_idx on public.ratings (fragrance_id);
create index fragrance_submissions_user_id_idx on public.fragrance_submissions (user_id);