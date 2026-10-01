-- LOCKDOWN (applied with the v1.9.0 release): progress can only come from the server functions
-- (complete_workout, claim_challenge_reward). DO NOT APPLY until every user is on
-- an app version that calls complete_workout (>= 1.8.0). Older builds still write
-- XP/history/streaks/Gate progress directly and would stop earning those things.
-- Apply by moving this file into supabase/migrations/ and running `db push`.
--
-- What it closes (each was a direct-from-the-browser forgery path):
--  * award_xp executable by any signed-in user
--  * workout_history INSERT/UPDATE (feeds the weekly leaderboard)
--  * user_streaks INSERT/UPDATE
--  * workouts.is_completed set to true by hand
--  * challenge_participants.current_progress / completed_at / status, which
--    claim_challenge_reward trusts when paying out a Gate

-- 1. XP can only be granted by SECURITY DEFINER server functions (owner = postgres).
revoke execute on function public.award_xp(uuid, integer) from public, anon, authenticated;

-- 2. History + streaks are server-written. Keep SELECT (leaderboards read them)
--    and the user's right to delete their own history.
drop policy if exists "Users modify own history" on public.workout_history;
drop policy if exists "Users update own history" on public.workout_history;
drop policy if exists "Users insert streak" on public.user_streaks;
drop policy if exists "Users update streak" on public.user_streaks;

-- 3. Users still create/edit/delete their own workouts, but cannot mark one
--    completed themselves.
create or replace function public.protect_workout_completion()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and coalesce(new.is_completed, false) then
      raise exception 'workouts are completed via complete_workout' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and coalesce(new.is_completed, false) and not coalesce(old.is_completed, false) then
      raise exception 'workouts are completed via complete_workout' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_workout_completion on public.workouts;
create trigger protect_workout_completion
  before insert or update on public.workouts
  for each row execute function public.protect_workout_completion();

-- 4. Gate participation: nobody sets their own progress.
drop policy if exists "Users update own participation" on public.challenge_participants;

create or replace function public.protect_participant_progress()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if coalesce(new.current_progress, 0) <> 0 or new.completed_at is not null
       or coalesce(new.status, 'active') <> 'active' then
      raise exception 'gate progress is server-managed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_participant_progress on public.challenge_participants;
create trigger protect_participant_progress
  before insert on public.challenge_participants
  for each row execute function public.protect_participant_progress();

-- 5. Gate rewards are effort-proportional and set by the SERVER. The app never
--    sends a reward; it used to get the column default (100 XP) whatever the
--    target, so a 1-workout Gate paid as much as a 30-workout one.
--      workouts: 15/workout   xp: 1 per 10 XP   duration: 1/min   streak: 10/day
--    Capped at 300. Solo Gates (only the creator in them) pay half at claim time.
create or replace function public.gate_reward_for(p_type text, p_target integer)
returns integer
language sql
immutable
as $$
  select least(300, greatest(10, case p_type
    when 'workouts' then 15 * p_target
    when 'xp'       then p_target / 10
    when 'duration' then p_target
    when 'streak'   then 10 * p_target
    else 10 end));
$$;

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
  end if;
  return new;
end;
$$;
drop trigger if exists set_gate_reward on public.challenges;
create trigger set_gate_reward
  before insert or update on public.challenges
  for each row execute function public.set_gate_reward();

create or replace function public.claim_challenge_reward(p_challenge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant_id uuid;
  v_user_id uuid := auth.uid();
  v_status text;
  v_target integer;
  v_progress integer;
  v_reward_xp integer;
  v_members integer;
begin
  select id, status, current_progress into v_participant_id, v_status, v_progress
  from public.challenge_participants
  where challenge_id = p_challenge_id and user_id = v_user_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Not a participant');
  end if;
  if v_status = 'completed' then
    return jsonb_build_object('success', false, 'message', 'Already claimed');
  end if;

  select target_value, reward_xp into v_target, v_reward_xp
  from public.challenges where id = p_challenge_id;

  if coalesce(v_progress, 0) < v_target then
    return jsonb_build_object('success', false, 'message', 'Goal not reached yet');
  end if;

  select count(*) into v_members from public.challenge_participants where challenge_id = p_challenge_id;
  if v_members < 2 then
    v_reward_xp := v_reward_xp / 2;
  end if;
  v_reward_xp := least(300, greatest(0, coalesce(v_reward_xp, 0)));

  -- Mark first, then pay. If the daily XP cap trips, the whole claim rolls back
  -- so the user can claim again tomorrow instead of losing the reward.
  update public.challenge_participants
  set status = 'completed', completed_at = coalesce(completed_at, now())
  where id = v_participant_id;

  if v_reward_xp > 0 then
    perform public.award_xp(v_user_id, v_reward_xp);
  end if;

  return jsonb_build_object('success', true, 'xp_awarded', v_reward_xp);
end;
$$;
