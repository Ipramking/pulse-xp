-- The leaderboard used to download every workout_history row for up to 100
-- users and count them in the browser. PostgREST silently truncates a
-- response at 1000 rows, so as usage grows the counts and weekly XP would be
-- wrong (and the payload huge). Aggregate in SQL instead: one small row per
-- user regardless of how much history exists.
create or replace function public.leaderboard_workout_stats(
  p_user_ids uuid[],
  p_week_start timestamptz
)
returns table (user_id uuid, workout_count bigint, weekly_xp bigint)
language sql
stable
as $$
  select
    h.user_id,
    count(*)::bigint as workout_count,
    coalesce(sum(h.xp_earned) filter (where h.completed_at >= p_week_start), 0)::bigint as weekly_xp
  from public.workout_history h
  where h.user_id = any(p_user_ids)
  group by h.user_id;
$$;

grant execute on function public.leaderboard_workout_stats(uuid[], timestamptz) to authenticated;
