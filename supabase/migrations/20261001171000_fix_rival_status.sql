-- rival_status clears a rivalry whose friendship has ended, which is a write; a
-- STABLE function may not write, so the first call that needed it would error.
create or replace function public.rival_status(p_week_start timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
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
