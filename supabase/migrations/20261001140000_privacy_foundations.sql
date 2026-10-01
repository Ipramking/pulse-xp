-- Privacy + integrity foundations (all additive; safe for installed app builds).
--
--  * public_profiles: the only profile fields other users should ever see
--  * display_name_available(): signup name check that works before login
--  * get_shared_workout(): open ONE shared workout by its link code, so the
--    shared_workouts table no longer has to be world-readable/listable
--  * complete_workout(): now also unlocks achievements server-side
--  * unique achievements per user

-- 1. Public face of a profile. Owned by postgres, so it reads profiles regardless
--    of the caller's RLS - which is exactly why it must expose only safe columns.
create or replace view public.public_profiles as
  select user_id, display_name, avatar_url, fitness_level, goals, workout_goal
  from public.profiles;
revoke all on public.public_profiles from public, anon;
grant select on public.public_profiles to authenticated;

-- 2. Name availability before an account exists (exact, case-insensitive; the
--    old check used ILIKE so "_" and "%" in a name acted as wildcards).
create or replace function public.display_name_available(p_name text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (
    select 1 from public.profiles where lower(display_name) = lower(btrim(p_name))
  );
$$;
revoke all on function public.display_name_available(text) from public;
grant execute on function public.display_name_available(text) to anon, authenticated;

-- 3. One shared workout by link code (includes the sharer's public card).
create or replace function public.get_shared_workout(p_share_code text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select to_jsonb(s) || jsonb_build_object(
           'sharer_name', coalesce(p.display_name, 'PULSE User'),
           'sharer_avatar', p.avatar_url,
           'sharer_streak', coalesce(st.current_streak, 0))
  from public.shared_workouts s
  left join public.profiles p on p.user_id = s.user_id
  left join public.user_streaks st on st.user_id = s.user_id
  where s.share_code = p_share_code
    and (s.expires_at is null or s.expires_at > now())
  limit 1;
$$;
revoke all on function public.get_shared_workout(text) from public;
grant execute on function public.get_shared_workout(text) to anon, authenticated;

-- 4. No duplicate achievements (verified: none exist).
create unique index if not exists user_achievements_user_achievement_key
  on public.user_achievements (user_id, achievement_id);

-- 5. complete_workout with server-side achievements
create or replace function public.complete_workout(p_workout_id uuid, p_local_date date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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

  -- ── Streak (same rules the client used, but on the server) ────────────────
  select current_streak, longest_streak, last_workout_date into st
  from public.user_streaks where user_id = v_uid for update;

  if not found then
    v_new_streak := 1;
    insert into public.user_streaks (user_id, current_streak, longest_streak, last_workout_date)
    values (v_uid, 1, 1, p_local_date);
  else
    v_old_streak := coalesce(st.current_streak, 0);
    if st.last_workout_date is not null and st.last_workout_date >= p_local_date then
      v_new_streak := v_old_streak; -- already trained today (or a clock set back): keep
    else
      if st.last_workout_date = p_local_date - 1 then
        v_new_streak := v_old_streak + 1;
      else
        v_new_streak := 1;
        if v_old_streak > 1 then
          v_penalized := true;
          v_prev_streak := v_old_streak;
        end if;
      end if;
      update public.user_streaks
      set current_streak = v_new_streak,
          longest_streak = greatest(coalesce(st.longest_streak, 0), v_new_streak),
          last_workout_date = p_local_date
      where user_id = v_uid;
    end if;
  end if;

  -- ── XP (ported from calculateWorkoutXp; the bonus uses the streak as it was
  --    BEFORE this workout, matching the client) ──────────────────────────────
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

  -- ── Persist ───────────────────────────────────────────────────────────────
  update public.workouts set is_completed = true where id = p_workout_id;

  insert into public.workout_history
    (user_id, workout_id, duration_seconds, exercises_completed, total_exercises, xp_earned, time_slot)
  values
    (v_uid, p_workout_id, v_duration, v_ex_count, v_ex_count, v_total_xp, w.time_slot);

  delete from public.workout_sessions where workout_id = p_workout_id;

  -- ── Gates: only ones that are actually running today ──────────────────────
  for r in
    select cp.id, cp.current_progress, c.challenge_type, c.target_value, c.title
    from public.challenge_participants cp
    join public.challenges c on c.id = cp.challenge_id
    where cp.user_id = v_uid
      and cp.completed_at is null
      and c.start_date <= p_local_date
      and c.end_date >= p_local_date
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

  -- ── Numbers the client needs for achievements / the results screen ───────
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
    'previous_streak', v_prev_streak,
    'total_workouts', v_total_workouts,
    'morning_workouts', v_morning,
    'night_workouts', v_night,
    'completed_gates', v_done_gates,
    'new_achievements', v_new_ach,
    'ss_awarded', coalesce((v_ss->>'awarded')::boolean, false)
  );
end;
$$;

revoke all on function public.complete_workout(uuid, date) from public, anon;
grant execute on function public.complete_workout(uuid, date) to authenticated;
