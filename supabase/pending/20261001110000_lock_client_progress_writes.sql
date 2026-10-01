-- LOCKDOWN: after this, progress can only come from the server functions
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
