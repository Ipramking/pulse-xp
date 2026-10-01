-- Features: streak freezes, performance logging, weekly System report,
-- rivals & shadows, seasonal leaderboards. Additive; safe for installed builds.
-- (complete_workout and the account functions are regenerated below.)

-- ============================================================================
-- A. STREAK FREEZES
-- Earn one every 7-day streak milestone (max 2 banked). It is spent
-- automatically when exactly ONE day was missed, so the streak survives.
-- ============================================================================
alter table public.user_streaks
  add column if not exists freezes smallint not null default 0;
alter table public.user_streaks
  add constraint user_streaks_freezes_range check (freezes between 0 and 2) not valid;

create or replace function public.protect_streak_columns()
returns trigger
language plpgsql
as $$
begin
  -- Only direct client writes are constrained; definer functions / service
  -- role (current_user is not authenticated/anon) pass through.
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.current_streak > 1 or new.longest_streak > 1 or new.freezes <> 0 then
        raise exception 'streak can only start at 1' using errcode = '42501';
      end if;
    else
      if new.freezes is distinct from old.freezes then
        raise exception 'streak freezes are server-managed' using errcode = '42501';
      end if;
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

-- complete_workout: streak freezes (earn at 7-day milestones, auto-spent on a single missed day)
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


-- ============================================================================
-- B. PERFORMANCE LOGGING (what you actually lifted / repped)
-- Self-reported and NOT trusted for XP; it feeds personal bests and lets the AI
-- raise difficulty from real numbers instead of the plan.
-- ============================================================================
create table if not exists public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 100),
  set_number smallint not null check (set_number between 1 and 50),
  reps smallint not null check (reps between 0 and 1000),
  weight_kg numeric(6,2) check (weight_kg is null or (weight_kg >= 0 and weight_kg <= 1000)),
  created_at timestamptz not null default now(),
  unique (user_id, workout_id, exercise_name, set_number)
);
create index if not exists set_logs_user_exercise_idx on public.set_logs (user_id, exercise_name, created_at desc);
alter table public.set_logs enable row level security;

create policy "Users read own set logs" on public.set_logs for select to authenticated
  using (auth.uid() = user_id);
create policy "Users log own sets" on public.set_logs for insert to authenticated
  with check (auth.uid() = user_id and (workout_id is null or exists (
    select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid())));
create policy "Users correct own set logs" on public.set_logs for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own set logs" on public.set_logs for delete to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- C. WEEKLY SYSTEM REPORT
-- ============================================================================
create or replace function public.level_for_xp(p_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_level integer := 1;
  v_threshold integer := 0;
  v_next integer := 100;
begin
  while p_xp >= v_next loop
    v_level := v_level + 1;
    v_threshold := v_next;
    v_next := v_threshold + floor(100 * power(v_level, 1.5));
  end loop;
  return v_level;
end;
$$;

-- Report for the 7 days starting p_week_start (a Monday, in the user's own
-- timezone p_tz). Everything is computed from server-recorded history.
create or replace function public.weekly_report(p_week_start date, p_tz text default 'UTC')
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text := coalesce(nullif(p_tz, ''), 'UTC');
  v_end date := p_week_start + 6;
  v_pstart date := p_week_start - 7;
  v_pend date := p_week_start - 1;
  v_xp int; v_n int; v_min int;
  v_pxp int; v_pn int; v_pmin int;
  v_days int;
  v_best jsonb;
  v_total int; v_after int; v_since int;
  v_rank int; v_prank int; v_participants int;
  v_streak int; v_freezes int;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_week_start is null or abs(p_week_start - current_date) > 400 then
    raise exception 'invalid week' using errcode = '22023';
  end if;
  begin
    perform now() at time zone v_tz;
  exception when others then
    v_tz := 'UTC';
  end;

  select coalesce(sum(xp_earned), 0), count(*), coalesce(round(sum(duration_seconds) / 60.0), 0)::int,
         count(distinct (completed_at at time zone v_tz)::date)
    into v_xp, v_n, v_min, v_days
  from public.workout_history
  where user_id = v_uid and (completed_at at time zone v_tz)::date between p_week_start and v_end;

  select coalesce(sum(xp_earned), 0), count(*), coalesce(round(sum(duration_seconds) / 60.0), 0)::int
    into v_pxp, v_pn, v_pmin
  from public.workout_history
  where user_id = v_uid and (completed_at at time zone v_tz)::date between v_pstart and v_pend;

  select jsonb_build_object('date', d, 'xp', xp) into v_best
  from (
    select (completed_at at time zone v_tz)::date d, sum(xp_earned)::int xp
    from public.workout_history
    where user_id = v_uid and (completed_at at time zone v_tz)::date between p_week_start and v_end
    group by 1 order by 2 desc, 1 limit 1
  ) b;

  select coalesce(total_xp, 0) into v_total from public.user_progression where user_id = v_uid;
  v_total := coalesce(v_total, 0);
  select coalesce(sum(xp_earned), 0) into v_since
  from public.workout_history where user_id = v_uid and (completed_at at time zone v_tz)::date >= p_week_start;
  select coalesce(sum(xp_earned), 0) into v_after
  from public.workout_history where user_id = v_uid and (completed_at at time zone v_tz)::date > v_end;

  -- Standing among everyone who trained that week, and the week before
  with this_week as (
    select user_id, sum(xp_earned) xp from public.workout_history
    where (completed_at at time zone v_tz)::date between p_week_start and v_end group by 1),
  last_week as (
    select user_id, sum(xp_earned) xp from public.workout_history
    where (completed_at at time zone v_tz)::date between v_pstart and v_pend group by 1)
  select
    case when v_xp > 0 then 1 + (select count(*) from this_week where xp > v_xp) end,
    case when v_pxp > 0 then 1 + (select count(*) from last_week where xp > v_pxp) end,
    (select count(*) from this_week)
  into v_rank, v_prank, v_participants;

  select coalesce(current_streak, 0), coalesce(freezes, 0) into v_streak, v_freezes
  from public.user_streaks where user_id = v_uid;

  return jsonb_build_object(
    'week_start', p_week_start, 'week_end', v_end,
    'xp', v_xp, 'prev_xp', v_pxp,
    'workouts', v_n, 'prev_workouts', v_pn,
    'minutes', v_min, 'prev_minutes', v_pmin,
    'active_days', v_days,
    'best_day', v_best,
    'level_start', public.level_for_xp(greatest(0, v_total - v_since)),
    'level_end', public.level_for_xp(greatest(0, v_total - v_after)),
    'rank', v_rank, 'prev_rank', v_prank, 'participants', v_participants,
    'streak', coalesce(v_streak, 0), 'freezes', coalesce(v_freezes, 0),
    -- Next week's Gate: one more workout than you managed, kept sensible
    'suggested_target', least(7, greatest(2, v_n + 1))
  );
end;
$$;
revoke all on function public.weekly_report(date, text) from public, anon;
grant execute on function public.weekly_report(date, text) to authenticated;

-- ============================================================================
-- D. RIVALS & SHADOWS
-- ============================================================================
create table if not exists public.rivalries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rival_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id <> rival_id)
);
alter table public.rivalries enable row level security;

create policy "Users read own rivalry" on public.rivalries for select to authenticated
  using (auth.uid() = user_id);
create policy "Users pick a friend as rival" on public.rivalries for insert to authenticated
  with check (auth.uid() = user_id and exists (
    select 1 from public.friends f
    where f.status = 'accepted'
      and ((f.user_id = auth.uid() and f.friend_id = rival_id) or (f.friend_id = auth.uid() and f.user_id = rival_id))));
create policy "Users change their rival" on public.rivalries for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (
    select 1 from public.friends f
    where f.status = 'accepted'
      and ((f.user_id = auth.uid() and f.friend_id = rival_id) or (f.friend_id = auth.uid() and f.user_id = rival_id))));
create policy "Users drop their rival" on public.rivalries for delete to authenticated
  using (auth.uid() = user_id);

-- p_week_start: this week's Monday 00:00 in the user's timezone, as a timestamptz.
-- "Shadow" = you last week, measured to the same point in the week.
create or replace function public.rival_status(p_week_start timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  v_elapsed interval;
  v_prev_start timestamptz;
  v_my_xp int; v_my_n int;
  v_sh_xp int; v_sh_n int;
  v_rival uuid;
  v_rival_json jsonb := null;
  v_ok boolean;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_elapsed := now() - p_week_start;
  if v_elapsed < interval '0' or v_elapsed > interval '8 days' then
    raise exception 'invalid week' using errcode = '22023';
  end if;
  v_prev_start := p_week_start - interval '7 days';

  select coalesce(sum(xp_earned), 0)::int, count(*)::int into v_my_xp, v_my_n
  from public.workout_history where user_id = v_uid and completed_at >= p_week_start;

  select coalesce(sum(xp_earned), 0)::int, count(*)::int into v_sh_xp, v_sh_n
  from public.workout_history
  where user_id = v_uid and completed_at >= v_prev_start and completed_at < v_prev_start + v_elapsed;

  select r.rival_id into v_rival from public.rivalries r where r.user_id = v_uid;
  if v_rival is not null then
    select exists (select 1 from public.friends f where f.status = 'accepted'
      and ((f.user_id = v_uid and f.friend_id = v_rival) or (f.friend_id = v_uid and f.user_id = v_rival)))
      into v_ok;
    if not v_ok then
      delete from public.rivalries where user_id = v_uid; -- no longer friends
      v_rival := null;
    end if;
  end if;

  if v_rival is not null then
    select jsonb_build_object(
      'user_id', v_rival,
      'display_name', coalesce(p.display_name, 'Rival'),
      'avatar_url', p.avatar_url,
      'level', coalesce(up.current_level, 1),
      'streak', coalesce(st.current_streak, 0),
      'xp_week', (select coalesce(sum(xp_earned), 0)::int from public.workout_history h
                  where h.user_id = v_rival and h.completed_at >= p_week_start),
      'workouts_week', (select count(*)::int from public.workout_history h
                        where h.user_id = v_rival and h.completed_at >= p_week_start),
      'last_workout', (select jsonb_build_object('title', w.title, 'xp', h.xp_earned,
                          'duration_seconds', h.duration_seconds, 'completed_at', h.completed_at)
                       from public.workout_history h left join public.workouts w on w.id = h.workout_id
                       where h.user_id = v_rival order by h.completed_at desc limit 1)
    ) into v_rival_json
    from public.profiles p
    left join public.user_progression up on up.user_id = p.user_id
    left join public.user_streaks st on st.user_id = p.user_id
    where p.user_id = v_rival;
  end if;

  return jsonb_build_object(
    'me', jsonb_build_object('xp_week', v_my_xp, 'workouts_week', v_my_n),
    'shadow', jsonb_build_object('xp', v_sh_xp, 'workouts', v_sh_n),
    'rival', v_rival_json
  );
end;
$$;
revoke all on function public.rival_status(timestamptz) from public, anon;
grant execute on function public.rival_status(timestamptz) to authenticated;

-- ============================================================================
-- E. SEASONAL LEADERBOARDS (calendar months, UTC)
-- Two divisions so newcomers aren't buried by early starters:
--   open   - everyone
--   rookie - accounts created within 30 days of the season's start (or during it)
-- A season only counts a player who completed >= 4 workouts in it.
-- ============================================================================
create table if not exists public.seasons (
  id text primary key check (id ~ '^[0-9]{4}-[0-9]{2}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  finalized_at timestamptz
);
alter table public.seasons enable row level security;
create policy "Seasons are public" on public.seasons for select to authenticated using (true);

create table if not exists public.season_results (
  season_id text not null references public.seasons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  division text not null check (division in ('open', 'rookie')),
  rank integer not null,
  season_xp integer not null,
  workouts integer not null,
  reward_xp integer not null default 0,
  title text,
  primary key (season_id, user_id, division)
);
create index if not exists season_results_user_idx on public.season_results (user_id);
alter table public.season_results enable row level security;
create policy "Season results are public" on public.season_results for select to authenticated using (true);

-- Live standings for the current month.
create or replace function public.season_leaderboard(p_division text default 'open', p_limit integer default 100)
returns table (
  rank integer, user_id uuid, display_name text, avatar_url text,
  season_xp integer, workouts integer, current_level integer, special_rank text,
  current_streak integer, goals text[], workout_goal text, is_me boolean
)
language sql
security definer
set search_path = public
stable
as $$
  with b as (select date_trunc('month', now() at time zone 'UTC') at time zone 'UTC' as s),
  earned as (
    select h.user_id, sum(h.xp_earned)::int xp, count(*)::int n
    from public.workout_history h, b
    where h.completed_at >= b.s and h.completed_at < b.s + interval '1 month'
    group by h.user_id
  ),
  ranked as (
    select row_number() over (order by e.xp desc, e.n desc, p.created_at, e.user_id)::int rk,
           e.user_id, e.xp, e.n
    from earned e
    join public.profiles p on p.user_id = e.user_id
    cross join b
    where e.n >= 4
      and (p_division <> 'rookie' or p.created_at >= b.s - interval '30 days')
  )
  select r.rk, r.user_id, coalesce(p.display_name, 'Anonymous'), p.avatar_url, r.xp, r.n,
         coalesce(up.current_level, 1), up.special_rank, coalesce(st.current_streak, 0),
         p.goals, p.workout_goal, (r.user_id = auth.uid())
  from ranked r
  join public.profiles p on p.user_id = r.user_id
  left join public.user_progression up on up.user_id = r.user_id
  left join public.user_streaks st on st.user_id = r.user_id
  where r.rk <= least(greatest(p_limit, 1), 200) or r.user_id = auth.uid()
  order by r.rk;
$$;
revoke all on function public.season_leaderboard(text, integer) from public, anon;
grant execute on function public.season_leaderboard(text, integer) to authenticated;

-- Closes a finished month: ranks both divisions, pays XP rewards, records badges.
-- Idempotent. Runs from pg_cron on the 1st; not callable by app users.
create or replace function public.finalize_season(p_season_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_div text;
  r record;
  v_reward int;
  v_title text;
  v_paid int;
begin
  if p_season_id !~ '^[0-9]{4}-[0-9]{2}$' then
    raise exception 'bad season id';
  end if;
  v_start := (p_season_id || '-01')::timestamp at time zone 'UTC';
  v_end := v_start + interval '1 month';
  if v_end > now() then
    return 'season not over yet';
  end if;
  if exists (select 1 from public.seasons where id = p_season_id and finalized_at is not null) then
    return 'already finalized';
  end if;

  insert into public.seasons (id, starts_at, ends_at) values (p_season_id, v_start, v_end)
  on conflict (id) do nothing;
  delete from public.season_results where season_id = p_season_id;

  foreach v_div in array array['open', 'rookie'] loop
    for r in
      with earned as (
        select h.user_id, sum(h.xp_earned)::int xp, count(*)::int n
        from public.workout_history h
        where h.completed_at >= v_start and h.completed_at < v_end
        group by h.user_id
      )
      select row_number() over (order by e.xp desc, e.n desc, p.created_at, e.user_id)::int rk,
             e.user_id, e.xp, e.n
      from earned e
      join public.profiles p on p.user_id = e.user_id
      where e.n >= 4 and (v_div = 'open' or p.created_at >= v_start - interval '30 days')
    loop
      if v_div = 'open' then
        v_reward := case when r.rk = 1 then 300 when r.rk = 2 then 200 when r.rk = 3 then 150
                         when r.rk <= 10 then 100 when r.rk <= 25 then 50 else 0 end;
      else
        v_reward := case when r.rk = 1 then 200 when r.rk = 2 then 150 when r.rk = 3 then 100
                         when r.rk <= 10 then 60 when r.rk <= 25 then 30 else 0 end;
      end if;
      v_title := case when r.rk = 1 then 'Champion' when r.rk = 2 then 'Runner-up' when r.rk = 3 then 'Third place'
                      when r.rk <= 10 then 'Top 10' when r.rk <= 25 then 'Top 25' else null end;
      if v_title is not null and v_div = 'rookie' then v_title := 'Rookie ' || v_title; end if;

      v_paid := 0;
      if v_reward > 0 then
        begin
          perform public.award_xp(r.user_id, v_reward);
          v_paid := v_reward;
        exception when others then
          v_paid := 0; -- e.g. hit the daily XP cap: keep the badge, skip the XP
        end;
      end if;

      insert into public.season_results (season_id, user_id, division, rank, season_xp, workouts, reward_xp, title)
      values (p_season_id, r.user_id, v_div, r.rk, r.xp, r.n, v_paid, v_title);
    end loop;
  end loop;

  update public.seasons set finalized_at = now() where id = p_season_id;
  return 'finalized';
end;
$$;
revoke all on function public.finalize_season(text) from public, anon, authenticated;

-- 00:10 UTC on the 1st: close the month that just ended
do $cron$
begin
  if exists (select 1 from cron.job where jobname = 'finalize-season') then
    perform cron.unschedule('finalize-season');
  end if;
  perform cron.schedule(
    'finalize-season', '10 0 1 * *',
    $$select public.finalize_season(to_char((now() at time zone 'UTC') - interval '1 day', 'YYYY-MM'))$$);
end;
$cron$;

-- ============================================================================
-- F. HOUSEKEEPING: retire the self-reported daily_actions table and keep the
-- account functions complete for the new tables.
-- ============================================================================
drop table if exists public.daily_actions;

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
