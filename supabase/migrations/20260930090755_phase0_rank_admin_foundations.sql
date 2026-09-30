-- Phase 0 of the onboarding/progression/admin spec: additive data-model
-- foundations only. No behavior changes yet - just the columns/tables later
-- phases build on.

-- ── Onboarding: multi-goal, equipment, starting-rank preference ─────────────
-- goals/equipment are new arrays; existing single-value workout_goal /
-- workout_location stay as-is and are read as a fallback for pre-existing
-- users who onboarded before this column existed.
alter table public.profiles
  add column if not exists goals text[],
  add column if not exists equipment text[],
  add column if not exists starting_rank_preference text
    check (starting_rank_preference in ('F','E','D','C','B','A','S'));

-- ── Progression: SS/SSS override ─────────────────────────────────────────────
-- Null = use the existing level-derived E-S letter (src/lib/rank.ts).
-- Non-null overrides it. SS is earned via a later eligibility check; SSS is
-- only ever set by the admin edge function.
alter table public.user_progression
  add column if not exists special_rank text
    check (special_rank in ('SS','SSS'));

-- ── Admin ─────────────────────────────────────────────────────────────────
-- No client-facing RLS policies on purpose: RLS is enabled with zero
-- policies, so this table is unreachable from anon/authenticated roles
-- entirely. The only access paths are the SECURITY DEFINER function below
-- (read-only, "am I an admin" check) and the service-role admin edge
-- function (Phase 2), which does all real admin reads/writes.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  added_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
grant execute on function public.am_i_admin() to authenticated;

-- Audit trail for every SSS grant/revoke. No client policies - written only
-- by the admin edge function via the service role.
create table if not exists public.sss_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  granted_by uuid not null references auth.users(id),
  action text not null check (action in ('grant','revoke')),
  reason text,
  created_at timestamptz not null default now()
);
alter table public.sss_grants enable row level security;

-- ── Daily-goal self-reports ───────────────────────────────────────────────
-- Only for the 2 daily goals that genuinely can't be derived from other
-- app data (sharing progress, drinking water) - everything else in
-- WeeklyGoals.tsx's daily pool becomes a real derivation in Phase 4. This is
-- a normal user-owned table (unlike admin_users/sss_grants above).
create table if not exists public.daily_actions (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, action, date)
);
alter table public.daily_actions enable row level security;

create policy "users manage their own daily_actions"
  on public.daily_actions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
