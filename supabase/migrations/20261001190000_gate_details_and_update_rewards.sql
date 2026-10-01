-- Gate detail pages + reserve-based "update" rewards + admin tooling.
--
-- A Gate can now be one of two kinds:
--   standard    - what exists today (hit a target, claim the Gate's reward)
--   app_update  - admin-created: a fixed XP reserve (e.g. 1000) paid out as a fixed
--                 amount per player (e.g. 50) to players who joined the Gate AND are
--                 verifiably on the updated app, until the reserve runs out.
--
-- Everything that moves XP is decided here on the server. The kind/reserve columns
-- can only be written by the admin RPC below: a user-created Gate is forced back to
-- 'standard', otherwise anyone could invent a reserve Gate and pay themselves.

-- ============================================================================
-- 1. Columns
-- ============================================================================
alter table public.challenges
  add column if not exists kind text not null default 'standard',
  add column if not exists reward_pool integer,
  add column if not exists reward_per_user integer,
  add column if not exists rewards_paid integer not null default 0,
  add column if not exists min_app_version text,
  add column if not exists required_platform text;

alter table public.challenges
  add constraint challenges_kind_check check (kind in ('standard', 'app_update')),
  add constraint challenges_reward_pool_range check (reward_pool is null or reward_pool between 0 and 100000),
  add constraint challenges_reward_per_user_range check (reward_per_user is null or reward_per_user between 0 and 500),
  add constraint challenges_min_version_fmt check (min_app_version is null or min_app_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  add constraint challenges_platform_check check (required_platform is null or required_platform in ('android', 'web'));

alter table public.challenge_participants
  add column if not exists reward_claimed_at timestamptz;

-- ============================================================================
-- 2. Users cannot mint reserve Gates (extends the server-set reward trigger)
-- ============================================================================
create or replace function public.set_gate_reward()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.target_value is null or new.target_value < 1 then
      raise exception 'gate target must be at least 1' using errcode = '22023';
    end if;
    -- Stop mass-creating tiny Gates to farm rewards.
    if tg_op = 'INSERT' and (
         select count(*) from public.challenges
         where creator_id = new.creator_id and created_at > now() - interval '24 hours') >= 3 then
      raise exception 'gate_limit: you can open 3 gates per day' using errcode = '54000';
    end if;
    new.reward_xp := public.gate_reward_for(new.challenge_type, new.target_value);

    -- Reserve/update settings are admin-only: pin them whatever the client sent.
    if tg_op = 'INSERT' then
      new.kind := 'standard';
      new.reward_pool := null;
      new.reward_per_user := null;
      new.rewards_paid := 0;
      new.min_app_version := null;
      new.required_platform := null;
    else
      new.kind := old.kind;
      new.reward_pool := old.reward_pool;
      new.reward_per_user := old.reward_per_user;
      new.rewards_paid := old.rewards_paid;
      new.min_app_version := old.min_app_version;
      new.required_platform := old.required_platform;
    end if;
  end if;
  return new;
end;
$$;

-- Nobody can join a Gate already marked as paid
create or replace function public.protect_participant_progress()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if coalesce(new.current_progress, 0) <> 0 or new.completed_at is not null
       or coalesce(new.status, 'active') <> 'active' or new.reward_claimed_at is not null then
      raise exception 'gate progress is server-managed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- ============================================================================
-- 3. Which app version is each player really running?
-- ============================================================================
create table if not exists public.user_app_versions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  app_version text not null check (app_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  platform text not null check (platform in ('android', 'web')),
  updated_at timestamptz not null default now()
);
alter table public.user_app_versions enable row level security;
-- no policies: written only through report_app_version(), read only by the functions below

create or replace function public.report_app_version(p_version text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_version is null or p_version !~ '^[0-9]+\.[0-9]+\.[0-9]+$' or p_platform not in ('android', 'web') then
    raise exception 'invalid version report' using errcode = '22023';
  end if;
  insert into public.user_app_versions (user_id, app_version, platform, updated_at)
  values (auth.uid(), p_version, p_platform, now())
  on conflict (user_id) do update
    set app_version = excluded.app_version, platform = excluded.platform, updated_at = now();
end;
$$;
revoke all on function public.report_app_version(text, text) from public, anon;
grant execute on function public.report_app_version(text, text) to authenticated;

-- numeric x.y.z comparison: -1, 0, 1
create or replace function public.semver_cmp(a text, b text)
returns integer
language plpgsql
immutable
as $$
declare
  i integer;
  pa integer;
  pb integer;
begin
  for i in 1..3 loop
    pa := coalesce(nullif(split_part(a, '.', i), '')::integer, 0);
    pb := coalesce(nullif(split_part(b, '.', i), '')::integer, 0);
    if pa <> pb then
      return case when pa < pb then -1 else 1 end;
    end if;
  end loop;
  return 0;
end;
$$;

-- ============================================================================
-- 4. Claiming the update reward (all checks server-side, reserve-limited)
-- ============================================================================
create or replace function public.claim_update_reward(p_challenge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  c record;
  p record;
  v_ver text;
  v_plat text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Lock the Gate row so two players can't both take the last slot
  select * into c from public.challenges where id = p_challenge_id for update;
  if not found or c.kind <> 'app_update' then
    return jsonb_build_object('success', false, 'message', 'This Gate has no update reward.');
  end if;
  -- Defence in depth: only an admin-made Gate may pay out a reserve
  if not exists (select 1 from public.admin_users where user_id = c.creator_id) then
    return jsonb_build_object('success', false, 'message', 'This Gate has no update reward.');
  end if;
  if current_date > c.end_date then
    return jsonb_build_object('success', false, 'message', 'This Gate has ended.');
  end if;

  select * into p from public.challenge_participants
   where challenge_id = c.id and user_id = v_uid for update;
  if not found then
    return jsonb_build_object('success', false, 'message', 'Join this Gate first.');
  end if;
  if p.reward_claimed_at is not null then
    return jsonb_build_object('success', false, 'message', 'You already claimed this reward.');
  end if;

  select app_version, platform into v_ver, v_plat from public.user_app_versions where user_id = v_uid;
  if v_ver is null then
    return jsonb_build_object('success', false, 'message', 'Open the updated app once so we can verify your version.');
  end if;
  if c.required_platform is not null and v_plat <> c.required_platform then
    return jsonb_build_object('success', false, 'message', 'This reward is for the updated Android app.');
  end if;
  if c.min_app_version is not null and public.semver_cmp(v_ver, c.min_app_version) < 0 then
    return jsonb_build_object('success', false, 'message', format('Update the app to v%s or newer to claim this reward.', c.min_app_version));
  end if;

  if c.rewards_paid + c.reward_per_user > c.reward_pool then
    return jsonb_build_object('success', false, 'message', 'The reward reserve has run out.');
  end if;

  begin
    perform public.award_xp(v_uid, c.reward_per_user);
  exception when others then
    return jsonb_build_object('success', false, 'message', 'XP limit reached for now - try again later.');
  end;

  update public.challenge_participants
     set reward_claimed_at = now(), status = 'completed',
         completed_at = coalesce(completed_at, now()), current_progress = c.target_value
   where id = p.id;
  update public.challenges set rewards_paid = rewards_paid + c.reward_per_user where id = c.id;

  return jsonb_build_object('success', true, 'xp_awarded', c.reward_per_user,
                            'reserve_left', c.reward_pool - c.rewards_paid - c.reward_per_user);
end;
$$;
revoke all on function public.claim_update_reward(uuid) from public, anon;
grant execute on function public.claim_update_reward(uuid) to authenticated;

-- What the app asks on launch: "is there an update reward waiting for me?"
create or replace function public.my_update_reward_status()
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  v_ver text;
  v_plat text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select app_version, platform into v_ver, v_plat from public.user_app_versions where user_id = v_uid;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'challenge_id', c.id,
      'title', c.title,
      'reward_per_user', c.reward_per_user,
      'reserve_left', c.reward_pool - c.rewards_paid,
      'joined', p.id is not null,
      'claimed', p.reward_claimed_at is not null,
      'eligible', v_ver is not null
                  and (c.required_platform is null or v_plat = c.required_platform)
                  and (c.min_app_version is null or public.semver_cmp(v_ver, c.min_app_version) >= 0)
    ))
    from public.challenges c
    left join public.challenge_participants p on p.challenge_id = c.id and p.user_id = v_uid
    where c.kind = 'app_update'
      and c.is_public
      and current_date between c.start_date and c.end_date
      and c.rewards_paid + c.reward_per_user <= c.reward_pool
      and exists (select 1 from public.admin_users a where a.user_id = c.creator_id)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.my_update_reward_status() from public, anon;
grant execute on function public.my_update_reward_status() to authenticated;

-- ============================================================================
-- 5. Everything the Gate detail page shows
-- ============================================================================
create or replace function public.gate_details(p_challenge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  c record;
  v_participants integer;
  v_completed integer;
  v_avg numeric;
  v_updated integer := 0;
  v_board jsonb;
  v_me jsonb;
  v_ver text;
  v_plat text;
  v_creator record;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into c from public.challenges where id = p_challenge_id;
  if not found then
    return null;
  end if;
  -- Same visibility the table's own policy enforces (this function bypasses RLS)
  if not (c.is_public or c.creator_id = v_uid
          or exists (select 1 from public.challenge_participants x where x.challenge_id = c.id and x.user_id = v_uid)) then
    return null;
  end if;

  select count(*),
         count(*) filter (where p.completed_at is not null or p.status = 'completed'),
         coalesce(avg(least(100, 100.0 * coalesce(p.current_progress, 0) / nullif(c.target_value, 0))), 0)
    into v_participants, v_completed, v_avg
  from public.challenge_participants p where p.challenge_id = c.id;

  if c.kind = 'app_update' then
    select count(*) into v_updated
    from public.challenge_participants p
    join public.user_app_versions v on v.user_id = p.user_id
    where p.challenge_id = c.id
      and (c.required_platform is null or v.platform = c.required_platform)
      and (c.min_app_version is null or public.semver_cmp(v.app_version, c.min_app_version) >= 0);
  end if;

  -- Ranked list: finished first (earliest finish wins), then by progress, then earliest to join
  select coalesce(jsonb_agg(row_to_json(t) order by t.rank), '[]'::jsonb) into v_board
  from (
    select row_number() over (
             order by (p.completed_at is not null or p.status = 'completed') desc,
                      case when c.kind = 'app_update' then p.reward_claimed_at else p.completed_at end asc nulls last,
                      coalesce(p.current_progress, 0) desc, p.joined_at asc)::int as rank,
           p.user_id,
           coalesce(pr.display_name, 'Anonymous') as display_name,
           pr.avatar_url,
           coalesce(p.current_progress, 0) as progress,
           least(100, round(100.0 * coalesce(p.current_progress, 0) / nullif(c.target_value, 0)))::int as pct,
           (p.completed_at is not null or p.status = 'completed') as completed,
           (p.user_id = v_uid) as is_me
    from public.challenge_participants p
    left join public.profiles pr on pr.user_id = p.user_id
    where p.challenge_id = c.id
    order by 1
    limit 25
  ) t;

  select app_version, platform into v_ver, v_plat from public.user_app_versions where user_id = v_uid;
  select jsonb_build_object(
           'joined', true,
           'progress', coalesce(p.current_progress, 0),
           'pct', least(100, round(100.0 * coalesce(p.current_progress, 0) / nullif(c.target_value, 0)))::int,
           'completed', (p.completed_at is not null or p.status = 'completed'),
           'claimed', p.reward_claimed_at is not null,
           'joined_at', p.joined_at)
    into v_me
  from public.challenge_participants p where p.challenge_id = c.id and p.user_id = v_uid;
  v_me := coalesce(v_me, jsonb_build_object('joined', false, 'progress', 0, 'pct', 0, 'completed', false, 'claimed', false));

  select coalesce(display_name, 'Anonymous') as display_name, avatar_url into v_creator
  from public.profiles where user_id = c.creator_id;

  return jsonb_build_object(
    'challenge', jsonb_build_object(
      'id', c.id, 'title', c.title, 'description', c.description,
      'challenge_type', c.challenge_type, 'target_value', c.target_value,
      'start_date', c.start_date, 'end_date', c.end_date,
      'days_left', greatest(0, c.end_date - current_date),
      'ended', current_date > c.end_date,
      'reward_xp', coalesce(c.reward_xp, 0),
      'is_public', c.is_public, 'share_code', c.share_code,
      'is_creator', c.creator_id = v_uid,
      'creator_name', v_creator.display_name, 'creator_avatar', v_creator.avatar_url,
      'kind', c.kind, 'reward_pool', c.reward_pool, 'reward_per_user', c.reward_per_user,
      'rewards_paid', c.rewards_paid, 'min_app_version', c.min_app_version,
      'required_platform', c.required_platform),
    'stats', jsonb_build_object(
      'participants', v_participants,
      'completed', v_completed,
      'in_progress', v_participants - v_completed,
      'avg_pct', round(v_avg)::int,
      'updated', v_updated,
      'slots_left', case when c.kind = 'app_update' and coalesce(c.reward_per_user, 0) > 0
                         then greatest(0, (c.reward_pool - c.rewards_paid) / c.reward_per_user) end),
    'board', v_board,
    'me', v_me,
    'my_app', jsonb_build_object('version', v_ver, 'platform', v_plat,
      'meets_requirement', v_ver is not null
        and (c.required_platform is null or v_plat = c.required_platform)
        and (c.min_app_version is null or public.semver_cmp(v_ver, c.min_app_version) >= 0))
  );
end;
$$;
revoke all on function public.gate_details(uuid) from public, anon;
grant execute on function public.gate_details(uuid) to authenticated;

-- ============================================================================
-- 6. Admin tooling (every function re-checks admin_users itself)
-- ============================================================================
create or replace function public.admin_create_gate(
  p_title text,
  p_description text,
  p_kind text,
  p_target integer,
  p_days integer,
  p_public boolean,
  p_reward_pool integer default null,
  p_reward_per_user integer default null,
  p_min_version text default null,
  p_platform text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_target integer := coalesce(p_target, 1);
  v_title text := btrim(coalesce(p_title, ''));
begin
  if v_uid is null or not exists (select 1 from public.admin_users where user_id = v_uid) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if char_length(v_title) not between 1 and 60 then
    raise exception 'title must be 1-60 characters' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 300 then
    raise exception 'description must be 300 characters or fewer' using errcode = '22023';
  end if;
  if p_kind not in ('standard', 'app_update') then
    raise exception 'unknown gate kind' using errcode = '22023';
  end if;
  if p_days is null or p_days not between 1 and 365 then
    raise exception 'duration must be 1-365 days' using errcode = '22023';
  end if;

  if p_kind = 'app_update' then
    if p_reward_pool is null or p_reward_per_user is null
       or p_reward_pool not between 1 and 100000 or p_reward_per_user not between 1 and 500
       or p_reward_per_user > p_reward_pool then
      raise exception 'set a reserve (1-100000) and a per-player reward (1-500, not above the reserve)' using errcode = '22023';
    end if;
    if p_min_version is null or p_min_version !~ '^[0-9]+\.[0-9]+\.[0-9]+$' then
      raise exception 'minimum app version must look like 1.9.1' using errcode = '22023';
    end if;
    if p_platform is not null and p_platform not in ('android', 'web') then
      raise exception 'platform must be android or web' using errcode = '22023';
    end if;
    v_target := 1;
  elsif v_target < 1 then
    raise exception 'target must be at least 1' using errcode = '22023';
  end if;

  insert into public.challenges (
    creator_id, title, description, challenge_type, target_value, start_date, end_date,
    is_public, share_code, reward_xp, kind, reward_pool, reward_per_user, min_app_version, required_platform)
  values (
    v_uid, v_title, nullif(btrim(coalesce(p_description, '')), ''), 'workouts', v_target,
    current_date, current_date + p_days, coalesce(p_public, true),
    upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
    case when p_kind = 'app_update' then 0 else public.gate_reward_for('workouts', v_target) end,
    p_kind,
    case when p_kind = 'app_update' then p_reward_pool end,
    case when p_kind = 'app_update' then p_reward_per_user end,
    case when p_kind = 'app_update' then p_min_version end,
    case when p_kind = 'app_update' then p_platform end)
  returning id into v_id;

  return v_id;
end;
$$;
revoke all on function public.admin_create_gate(text, text, text, integer, integer, boolean, integer, integer, text, text) from public, anon;
grant execute on function public.admin_create_gate(text, text, text, integer, integer, boolean, integer, integer, text, text) to authenticated;

create or replace function public.admin_list_gates()
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admin_users where user_id = auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'kind', c.kind, 'end_date', c.end_date,
      'ended', current_date > c.end_date,
      'reward_pool', c.reward_pool, 'reward_per_user', c.reward_per_user, 'rewards_paid', c.rewards_paid,
      'min_app_version', c.min_app_version, 'required_platform', c.required_platform,
      'participants', (select count(*) from public.challenge_participants p where p.challenge_id = c.id),
      'claimed', (select count(*) from public.challenge_participants p where p.challenge_id = c.id and p.reward_claimed_at is not null)
    ) order by c.created_at desc)
    from public.challenges c
    where exists (select 1 from public.admin_users a where a.user_id = c.creator_id)
    limit 50
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_gates() from public, anon;
grant execute on function public.admin_list_gates() to authenticated;

create or replace function public.admin_end_gate(p_challenge_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admin_users where user_id = auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  -- Only Gates made by an admin; leftover reserve is simply never paid out
  update public.challenges set end_date = current_date - 1
   where id = p_challenge_id and exists (select 1 from public.admin_users a where a.user_id = creator_id);
  if not found then
    raise exception 'gate not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.admin_end_gate(uuid) from public, anon;
grant execute on function public.admin_end_gate(uuid) to authenticated;

-- ============================================================================
-- 7. Turn the existing "UPDATE NOW" notice into a real reserve Gate
-- ============================================================================
update public.challenges
   set kind = 'app_update',
       title = 'Update to v1.9.1 and earn 50 XP',
       description = 'Install the latest Pulse XP APK (pulse-xp.vercel.app/apk), open it, join this Gate and claim 50 XP. 1,000 XP reserve: the first 20 players to update get paid.',
       target_value = 1, reward_xp = 0,
       reward_pool = 1000, reward_per_user = 50,
       min_app_version = '1.9.1', required_platform = 'android',
       start_date = current_date, end_date = current_date + 60
 where share_code = 'UPDATE190';

-- complete_workout: skip app_update Gates
CREATE OR REPLACE FUNCTION public.complete_workout(p_workout_id uuid, p_local_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  w record;
  st record;
  r record;
  v_started timestamptz;
  v_elapsed integer;
  v_duration integer;
  v_ex_count integer;
  v_total_sets integer;
  v_min_seconds integer;

  v_old_streak integer := 0;
  v_freezes integer := 0;
  v_freeze_used boolean := false;
  v_freeze_earned boolean := false;
  v_new_streak integer;
  v_prev_streak integer := 0;
  v_penalized boolean := false;

  v_base integer;
  v_bonus integer := 0;
  v_streak_bonus integer;
  v_est integer;
  v_time_bonus integer;
  v_total_xp integer;
  v_pace_cap integer;
  v_breakdown jsonb := '[]'::jsonb;
  v_xp_capped boolean := false;
  v_level integer;
  v_leveled boolean := false;

  v_new_progress integer;
  v_done_gates jsonb := '[]'::jsonb;
  v_ss jsonb;
  v_total_workouts bigint;
  v_morning bigint;
  v_night bigint;
  v_new_ach jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- The client sends its local calendar day (streaks are per user-local day).
  -- Allow +/-1 day of timezone skew; anything further is a spoofed clock.
  if p_local_date is null or abs(p_local_date - current_date) > 1 then
    raise exception 'invalid_date' using errcode = '22023';
  end if;

  -- Lock the row so concurrent completions serialise.
  select * into w from public.workouts where id = p_workout_id and user_id = v_uid for update;
  if not found then
    raise exception 'workout not found' using errcode = 'P0002';
  end if;
  if coalesce(w.is_completed, false) then
    return jsonb_build_object('already_completed', true);
  end if;

  select started_at into v_started
  from public.workout_sessions where workout_id = p_workout_id and user_id = v_uid;
  if v_started is null then
    raise exception 'no_active_session' using errcode = 'P0001';
  end if;

  if jsonb_typeof(w.exercises) is distinct from 'array' or jsonb_array_length(w.exercises) = 0 then
    raise exception 'no_exercises' using errcode = '22023';
  end if;
  v_ex_count := jsonb_array_length(w.exercises);

  select coalesce(sum(case when (e->>'sets') ~ '^[0-9]+$' then least((e->>'sets')::int, 20) else 1 end), v_ex_count)
  into v_total_sets
  from jsonb_array_elements(w.exercises) e;

  -- Real elapsed time on the SERVER clock. Nobody does a set in under ~10s, so
  -- a workout that finished faster than that cannot be genuine.
  v_elapsed := greatest(0, extract(epoch from (now() - v_started))::int);
  v_min_seconds := greatest(30, 10 * v_total_sets);
  if v_elapsed < v_min_seconds then
    raise exception 'too_fast' using errcode = 'P0001', hint = v_min_seconds::text;
  end if;
  v_duration := least(v_elapsed, 7200);

  -- ------ Streak (same rules the client used, but on the server) ------------------------------------------------
  select current_streak, longest_streak, last_workout_date, freezes into st
  from public.user_streaks where user_id = v_uid for update;

  if not found then
    v_new_streak := 1;
    insert into public.user_streaks (user_id, current_streak, longest_streak, last_workout_date)
    values (v_uid, 1, 1, p_local_date);
  else
    v_old_streak := coalesce(st.current_streak, 0);
    v_freezes := coalesce(st.freezes, 0);
    if st.last_workout_date is not null and st.last_workout_date >= p_local_date then
      v_new_streak := v_old_streak; -- already trained today (or a clock set back): keep
    else
      if st.last_workout_date = p_local_date - 1 then
        v_new_streak := v_old_streak + 1;
      elsif st.last_workout_date = p_local_date - 2 and v_freezes > 0 and v_old_streak > 0 then
        -- Exactly one day was missed and a streak freeze is banked: spend it, keep the streak
        v_new_streak := v_old_streak + 1;
        v_freezes := v_freezes - 1;
        v_freeze_used := true;
      else
        v_new_streak := 1;
        if v_old_streak > 1 then
          v_penalized := true;
          v_prev_streak := v_old_streak;
        end if;
      end if;
      -- Earn a freeze at every 7-day milestone (max 2 banked)
      if v_new_streak > v_old_streak and v_new_streak % 7 = 0 and v_freezes < 2 then
        v_freezes := v_freezes + 1;
        v_freeze_earned := true;
      end if;
      update public.user_streaks
      set current_streak = v_new_streak,
          longest_streak = greatest(coalesce(st.longest_streak, 0), v_new_streak),
          last_workout_date = p_local_date,
          freezes = v_freezes
      where user_id = v_uid;
    end if;
  end if;

  -- ------ XP (ported from calculateWorkoutXp; the bonus uses the streak as it was
  --    BEFORE this workout, matching the client) ------------------------------------------------------------------------------------------
  v_base := case w.difficulty when 'intermediate' then 75 when 'advanced' then 100 else 50 end;
  v_breakdown := v_breakdown || to_jsonb(format('Base XP (%s): +%s', coalesce(w.difficulty, 'beginner'), v_base));

  if v_old_streak > 0 then
    v_streak_bonus := floor(v_base * least(v_old_streak * 0.1, 0.5))::int;
    v_bonus := v_bonus + v_streak_bonus;
    v_breakdown := v_breakdown || to_jsonb(format('Streak bonus (%s days): +%s', v_old_streak, v_streak_bonus));
  end if;

  v_bonus := v_bonus + 25;
  v_breakdown := v_breakdown || to_jsonb('Full completion: +25'::text);

  if w.time_slot = 'morning' then
    v_bonus := v_bonus + 10;
    v_breakdown := v_breakdown || to_jsonb('Early bird bonus: +10'::text);
  end if;

  -- Workouts are user-buildable, so bound the size term: it can't be inflated
  -- by stuffing a workout with exercises.
  v_est := greatest(20, least(v_ex_count, 20) * 3);
  if v_est > 20 then
    v_time_bonus := ((v_est - 20) / 5) * 5;
    if v_time_bonus > 0 then
      v_bonus := v_bonus + v_time_bonus;
      v_breakdown := v_breakdown || to_jsonb(format('Endurance bonus (>20m): +%s', v_time_bonus));
    end if;
  end if;

  v_total_xp := least(v_base + v_bonus, 250);

  -- Pace limit: at most 1 XP per 4 real seconds (15 XP/min). Real sessions in
  -- the data earn ~100-140 XP over 12+ minutes, comfortably under this; a
  -- 60-second tap-through does not.
  v_pace_cap := v_duration / 4;
  if v_total_xp > v_pace_cap then
    v_total_xp := v_pace_cap;
    v_breakdown := v_breakdown || to_jsonb('Pace limit applied (finished very quickly)'::text);
  end if;

  if v_total_xp > 0 then
    begin
      select a.new_level, a.leveled_up into v_level, v_leveled
      from public.award_xp(v_uid, v_total_xp) a;
    exception when sqlstate '54000' then
      -- Hourly/daily XP cap reached: the workout still counts, it just earns 0.
      v_xp_capped := true;
      v_total_xp := 0;
    end;
  end if;
  if v_level is null then
    select current_level into v_level from public.user_progression where user_id = v_uid;
    v_level := coalesce(v_level, 1);
  end if;

  -- ------ Persist ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  update public.workouts set is_completed = true where id = p_workout_id;

  insert into public.workout_history
    (user_id, workout_id, duration_seconds, exercises_completed, total_exercises, xp_earned, time_slot)
  values
    (v_uid, p_workout_id, v_duration, v_ex_count, v_ex_count, v_total_xp, w.time_slot);

  delete from public.workout_sessions where workout_id = p_workout_id;

  -- ------ Gates: only ones that are actually running today ------------------------------------------------------------------
  for r in
    select cp.id, cp.current_progress, c.challenge_type, c.target_value, c.title
    from public.challenge_participants cp
    join public.challenges c on c.id = cp.challenge_id
    where cp.user_id = v_uid
      and cp.completed_at is null
      and c.start_date <= p_local_date
      and c.end_date >= p_local_date
      and c.kind = 'standard'  -- update/reserve Gates are claimed, not progressed by workouts
  loop
    v_new_progress := case r.challenge_type
      when 'workouts' then coalesce(r.current_progress, 0) + 1
      when 'xp'       then coalesce(r.current_progress, 0) + v_total_xp
      when 'duration' then coalesce(r.current_progress, 0) + (v_duration / 60)
      when 'streak'   then v_new_streak
      else coalesce(r.current_progress, 0)
    end;

    if v_new_progress is distinct from r.current_progress then
      update public.challenge_participants
      set current_progress = v_new_progress,
          completed_at = case when v_new_progress >= r.target_value then now() else null end
      where id = r.id;

      if v_new_progress >= r.target_value then
        v_done_gates := v_done_gates || to_jsonb(r.title);
      end if;
    end if;
  end loop;

  -- ------ Numbers the client needs for achievements / the results screen ---------------------
  select count(*), count(*) filter (where time_slot = 'morning'), count(*) filter (where time_slot = 'night')
  into v_total_workouts, v_morning, v_night
  from public.workout_history where user_id = v_uid;

  -- Achievements are unlocked here, from server-verified numbers, instead of
  -- the browser inserting rows. Idempotent: already-unlocked ones are skipped.
  with wanted(id, ok) as (values
    ('first_workout', v_total_workouts >= 1),
    ('workouts_10',   v_total_workouts >= 10),
    ('workouts_50',   v_total_workouts >= 50),
    ('streak_3',      v_new_streak >= 3),
    ('streak_7',      v_new_streak >= 7),
    ('streak_30',     v_new_streak >= 30),
    ('level_5',       v_level >= 5),
    ('level_10',      v_level >= 10),
    ('early_bird',    v_morning >= 5),
    ('night_owl',     v_night >= 5)
  ), ins as (
    insert into public.user_achievements (user_id, achievement_id)
    select v_uid, id from wanted where ok
    on conflict (user_id, achievement_id) do nothing
    returning achievement_id
  )
  select coalesce(jsonb_agg(achievement_id), '[]'::jsonb) into v_new_ach from ins;

  v_ss := public.check_ss_eligibility();

  return jsonb_build_object(
    'already_completed', false,
    'workout_title', w.title,
    'exercises', v_ex_count,
    'duration_seconds', v_duration,
    'xp_earned', v_total_xp,
    'xp_breakdown', v_breakdown,
    'xp_capped', v_xp_capped,
    'leveled_up', v_leveled,
    'new_level', v_level,
    'new_streak', v_new_streak,
    'was_penalized', v_penalized,
    'freeze_used', v_freeze_used,
    'freeze_earned', v_freeze_earned,
    'freezes_left', v_freezes,
    'previous_streak', v_prev_streak,
    'total_workouts', v_total_workouts,
    'morning_workouts', v_morning,
    'night_workouts', v_night,
    'completed_gates', v_done_gates,
    'new_achievements', v_new_ach,
    'ss_awarded', coalesce((v_ss->>'awarded')::boolean, false)
  );
end;
$function$;

revoke all on function public.complete_workout(uuid, date) from public, anon;
grant execute on function public.complete_workout(uuid, date) to authenticated;


-- account deletion / export now include the app-version record
create or replace function public.delete_account_data(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    raise exception 'user id required';
  end if;

  delete from public.challenge_participants
   where challenge_id in (select id from public.challenges where creator_id = p_user_id);
  delete from public.challenges where creator_id = p_user_id;
  delete from public.challenge_participants where user_id = p_user_id;

  delete from public.rivalries where user_id = p_user_id or rival_id = p_user_id;
  delete from public.season_results where user_id = p_user_id;
  delete from public.set_logs where user_id = p_user_id;

  delete from public.shared_workouts where user_id = p_user_id;
  delete from public.workout_history where user_id = p_user_id;
  delete from public.workout_sessions where user_id = p_user_id;
  delete from public.workouts where user_id = p_user_id;
  delete from public.custom_workouts where user_id = p_user_id;

  delete from public.food_logs where user_id = p_user_id;
  delete from public.body_measurements where user_id = p_user_id;
  delete from public.user_achievements where user_id = p_user_id;
  delete from public.push_subscriptions where user_id = p_user_id;

  delete from public.friends where user_id = p_user_id or friend_id = p_user_id;

  delete from public.xp_award_log where user_id = p_user_id;
  delete from public.user_app_versions where user_id = p_user_id;
  delete from public.api_rate_limits where user_id = p_user_id;
  delete from public.sss_grants where user_id = p_user_id or granted_by = p_user_id;
  delete from public.admin_users where user_id = p_user_id;

  delete from public.user_streaks where user_id = p_user_id;
  delete from public.user_progression where user_id = p_user_id;
  delete from public.profiles where user_id = p_user_id;
end;
$$;
revoke all on function public.delete_account_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_account_data(uuid) to service_role;

create or replace function public.export_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select email into v_email from auth.users where id = v_uid;

  return jsonb_build_object(
    'exported_at', now(),
    'account', jsonb_build_object('user_id', v_uid, 'email', v_email),
    'profile', (select to_jsonb(p) from public.profiles p where p.user_id = v_uid),
    'progression', (select to_jsonb(p) from public.user_progression p where p.user_id = v_uid),
    'streak', (select to_jsonb(s) from public.user_streaks s where s.user_id = v_uid),
    'workouts', coalesce((select jsonb_agg(to_jsonb(w) order by w.created_at) from public.workouts w where w.user_id = v_uid), '[]'),
    'workout_history', coalesce((select jsonb_agg(to_jsonb(h) order by h.completed_at) from public.workout_history h where h.user_id = v_uid), '[]'),
    'set_logs', coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at) from public.set_logs l where l.user_id = v_uid), '[]'),
    'custom_workouts', coalesce((select jsonb_agg(to_jsonb(c)) from public.custom_workouts c where c.user_id = v_uid), '[]'),
    'food_logs', coalesce((select jsonb_agg(to_jsonb(f) order by f.created_at) from public.food_logs f where f.user_id = v_uid), '[]'),
    'body_measurements', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at) from public.body_measurements b where b.user_id = v_uid), '[]'),
    'achievements', coalesce((select jsonb_agg(to_jsonb(a)) from public.user_achievements a where a.user_id = v_uid), '[]'),
    'season_results', coalesce((select jsonb_agg(to_jsonb(s)) from public.season_results s where s.user_id = v_uid), '[]'),
    'rival', (select to_jsonb(r) from public.rivalries r where r.user_id = v_uid),
    'app_version', (select to_jsonb(v) from public.user_app_versions v where v.user_id = v_uid),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('status', f.status, 'since', f.created_at,
        'other_user_id', case when f.user_id = v_uid then f.friend_id else f.user_id end,
        'other_display_name', (select display_name from public.profiles pp
            where pp.user_id = case when f.user_id = v_uid then f.friend_id else f.user_id end)))
        from public.friends f where f.user_id = v_uid or f.friend_id = v_uid), '[]'),
    'gates_created', coalesce((select jsonb_agg(to_jsonb(c)) from public.challenges c where c.creator_id = v_uid), '[]'),
    'gates_joined', coalesce((select jsonb_agg(to_jsonb(cp)) from public.challenge_participants cp where cp.user_id = v_uid), '[]'),
    'shared_workouts', coalesce((select jsonb_agg(to_jsonb(s)) from public.shared_workouts s where s.user_id = v_uid), '[]'),
    'xp_award_log', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.xp_award_log x where x.user_id = v_uid), '[]'),
    'push_devices', coalesce((select jsonb_agg(jsonb_build_object('platform', ps.platform, 'registered_at', ps.created_at))
        from public.push_subscriptions ps where ps.user_id = v_uid), '[]')
  );
end;
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

