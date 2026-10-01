-- Account deletion + data export (privacy rights: erasure and access).
--
-- Most tables reference auth.users with NO ACTION, so a plain
-- `delete from auth.users` fails. delete_account_data() removes a user's rows
-- in dependency order; the delete-account edge function then removes their
-- storage files and finally the auth user itself.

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

  -- Gates the user created: everyone else's participation goes with them.
  delete from public.challenge_participants
   where challenge_id in (select id from public.challenges where creator_id = p_user_id);
  delete from public.challenges where creator_id = p_user_id;
  delete from public.challenge_participants where user_id = p_user_id;

  -- Workout data. shared_workouts points at history, history at workouts.
  delete from public.shared_workouts where user_id = p_user_id;
  delete from public.workout_history where user_id = p_user_id;
  delete from public.workout_sessions where user_id = p_user_id;
  delete from public.workouts where user_id = p_user_id;
  delete from public.custom_workouts where user_id = p_user_id;

  delete from public.food_logs where user_id = p_user_id;
  delete from public.body_measurements where user_id = p_user_id;
  delete from public.user_achievements where user_id = p_user_id;
  delete from public.daily_actions where user_id = p_user_id;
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

-- Everything the app holds about the caller, as one JSON document.
-- Push tokens are credentials, so only their metadata is included.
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
    'custom_workouts', coalesce((select jsonb_agg(to_jsonb(c)) from public.custom_workouts c where c.user_id = v_uid), '[]'),
    'food_logs', coalesce((select jsonb_agg(to_jsonb(f) order by f.created_at) from public.food_logs f where f.user_id = v_uid), '[]'),
    'body_measurements', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at) from public.body_measurements b where b.user_id = v_uid), '[]'),
    'achievements', coalesce((select jsonb_agg(to_jsonb(a)) from public.user_achievements a where a.user_id = v_uid), '[]'),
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
