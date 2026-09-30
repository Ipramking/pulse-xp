-- Phase 2: SS-rank eligibility check. SS is earned automatically (unlike
-- SSS, which only the admin edge function can set) once a user has reached
-- S rank AND shown sustained effort - not just hit a level threshold.
--
-- Eligibility: level >= 41 (S) AND >= 100 completed workouts AND a current
-- streak >= 14 days. Runs as the caller (auth.uid()), so a user can only
-- ever check/award their own row - never another user's.
create or replace function public.check_ss_eligibility()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_level int;
  v_special text;
  v_workout_count int;
  v_streak int;
  v_awarded boolean := false;
begin
  if v_user_id is null then
    return jsonb_build_object('awarded', false, 'reason', 'not_authenticated');
  end if;

  select current_level, special_rank into v_level, v_special
  from public.user_progression where user_id = v_user_id;

  if v_special is not null then
    return jsonb_build_object('awarded', false, 'reason', 'already_has_special_rank', 'special_rank', v_special);
  end if;

  if v_level is null or v_level < 41 then
    return jsonb_build_object('awarded', false, 'reason', 'rank_too_low');
  end if;

  select count(*) into v_workout_count from public.workout_history where user_id = v_user_id;
  select coalesce(current_streak, 0) into v_streak from public.user_streaks where user_id = v_user_id;

  if v_workout_count >= 100 and coalesce(v_streak, 0) >= 14 then
    update public.user_progression set special_rank = 'SS' where user_id = v_user_id;
    v_awarded := true;
  end if;

  return jsonb_build_object(
    'awarded', v_awarded,
    'workout_count', v_workout_count,
    'streak', v_streak
  );
end;
$$;

grant execute on function public.check_ss_eligibility() to authenticated;
