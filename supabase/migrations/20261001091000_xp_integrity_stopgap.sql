-- Stopgap XP / progress integrity hardening. This does NOT make cheating
-- impossible (the real fix is a server-side "complete workout" function that
-- computes XP itself); it closes the open doors and bounds what's left.
--
-- Found while auditing:
--  * award_xp(p_user_id, p_xp_amount) never checked p_user_id against the
--    caller, so any signed-in user could add OR SUBTRACT XP for ANY user, and
--    negative / enormous amounts were accepted.
--  * challenges.reward_xp was unbounded, so a self-made Gate could pay any XP.
--  * workout_history.xp_earned was unbounded (feeds the weekly leaderboard)
--    and nothing stopped the same workout being logged twice.
--  * user_streaks could be set to any value directly.

-- ── 1. award_xp: caller check, amount bounds, rolling caps ──────────────────
create table if not exists public.xp_award_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  amount integer not null,
  created_at timestamptz not null default now()
);
create index if not exists xp_award_log_user_time_idx on public.xp_award_log (user_id, created_at desc);
alter table public.xp_award_log enable row level security;
-- No policies: written only by award_xp (SECURITY DEFINER).

create or replace function public.award_xp(p_user_id uuid, p_xp_amount integer)
returns table(new_total_xp integer, new_level integer, xp_to_next integer, leveled_up boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_xp integer;
  v_current_level integer;
  v_new_level integer;
  v_xp_for_next_level integer;
  v_leveled_up boolean := false;
  v_last_hour integer;
  v_last_day integer;
begin
  -- Largest legitimate single award is ~250 (best workout) / 300 (Gate reward cap).
  if p_xp_amount is null or p_xp_amount <= 0 or p_xp_amount > 300 then
    raise exception 'invalid xp amount' using errcode = '22023';
  end if;

  -- auth.uid() is the real caller even inside this definer function; it is
  -- null only for the service role / internal use.
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'cannot award xp to another user' using errcode = '42501';
  end if;

  select coalesce(sum(amount), 0) into v_last_hour
  from public.xp_award_log where user_id = p_user_id and created_at > now() - interval '1 hour';
  select coalesce(sum(amount), 0) into v_last_day
  from public.xp_award_log where user_id = p_user_id and created_at > now() - interval '24 hours';

  if v_last_hour + p_xp_amount > 1000 or v_last_day + p_xp_amount > 2500 then
    raise exception 'xp rate limit reached' using errcode = '54000';
  end if;

  insert into public.xp_award_log (user_id, amount) values (p_user_id, p_xp_amount);

  -- Get or create progression
  select total_xp, current_level into v_current_xp, v_current_level
  from public.user_progression where user_id = p_user_id;

  if not found then
    insert into public.user_progression (user_id, total_xp, current_level)
    values (p_user_id, 0, 1)
    returning total_xp, current_level into v_current_xp, v_current_level;
  end if;

  v_current_xp := v_current_xp + p_xp_amount;

  -- Level formula: each level requires 100 * (level^1.5) XP (unchanged)
  v_new_level := 1;
  declare
    v_xp_threshold integer := 0;
    v_next_threshold integer := 100;
  begin
    while v_current_xp >= v_next_threshold loop
      v_new_level := v_new_level + 1;
      v_xp_threshold := v_next_threshold;
      v_next_threshold := v_xp_threshold + floor(100 * power(v_new_level, 1.5));
    end loop;
    v_xp_for_next_level := v_next_threshold - v_xp_threshold;
  end;

  if v_new_level > v_current_level then
    v_leveled_up := true;
  end if;

  update public.user_progression
  set total_xp = v_current_xp,
      current_level = v_new_level,
      xp_to_next_level = v_xp_for_next_level
  where user_id = p_user_id;

  return query select v_current_xp, v_new_level, v_xp_for_next_level, v_leveled_up;
end;
$$;

-- ── 2. Bound what the other XP paths can claim ──────────────────────────────
alter table public.challenges
  add constraint challenges_reward_xp_range check (reward_xp is null or (reward_xp >= 0 and reward_xp <= 300));

alter table public.workout_history
  add constraint workout_history_xp_range check (xp_earned is null or (xp_earned >= 0 and xp_earned <= 300));

-- The client comments assume this exists; it didn't, so one workout could be
-- logged repeatedly. (Verified no existing duplicates before adding.)
alter table public.workout_history
  add constraint workout_history_user_workout_key unique (user_id, workout_id);

-- ── 3. Streaks: at most +1 per calendar day, never into the future ──────────
create or replace function public.protect_streak_columns()
returns trigger
language plpgsql
as $$
begin
  -- Only direct client writes are constrained; definer functions / service
  -- role (current_user is not authenticated/anon) pass through.
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.current_streak > 1 or new.longest_streak > 1 then
        raise exception 'streak can only start at 1' using errcode = '42501';
      end if;
    else
      if new.current_streak > old.current_streak then
        if new.current_streak > old.current_streak + 1
           or old.last_workout_date is null
           or new.last_workout_date is null
           or new.last_workout_date <= old.last_workout_date then
          raise exception 'streak can only grow by 1 per new day' using errcode = '42501';
        end if;
      end if;
      if new.longest_streak > greatest(old.longest_streak, new.current_streak) then
        raise exception 'invalid longest streak' using errcode = '42501';
      end if;
    end if;
    if new.last_workout_date is not null and new.last_workout_date > current_date + 1 then
      raise exception 'invalid workout date' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_streak_columns on public.user_streaks;
create trigger protect_streak_columns
  before insert or update on public.user_streaks
  for each row execute function public.protect_streak_columns();
