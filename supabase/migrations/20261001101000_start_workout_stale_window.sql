-- Match the client's own saved-session expiry (24h). With 3h, a user who
-- resumed a half-finished workout later the same day got a fresh server clock
-- and could be wrongly rejected as "too fast" when finishing the remaining sets.
-- Duration is still capped at 2h server-side, so a long-idle session can't
-- inflate anything.
create or replace function public.start_workout(p_workout_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_started timestamptz;
  v_done boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select coalesce(is_completed, false) into v_done
  from public.workouts where id = p_workout_id and user_id = v_uid;
  if not found then
    raise exception 'workout not found' using errcode = 'P0002';
  end if;
  if v_done then
    return null;
  end if;

  insert into public.workout_sessions (workout_id, user_id, started_at)
  values (p_workout_id, v_uid, now())
  on conflict (workout_id) do update
    set started_at = case
      when public.workout_sessions.started_at < now() - interval '24 hours' then now()
      else public.workout_sessions.started_at
    end
  returning started_at into v_started;

  return v_started;
end;
$$;
