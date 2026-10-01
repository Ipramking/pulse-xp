-- gate_details: expose whether the reward was actually CLAIMED (status='completed' for
-- ordinary Gates). 'completed' alone only means the target was reached.
create or replace function public.gate_details(p_challenge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_uid uuid := auth.uid();
  c record;
  v_participants integer;
  v_completed integer;
  v_avg numeric;
  v_updated integer := 0;
  v_board jsonb;
  v_me jsonb;
  v_ver text;
  v_plat text;
  v_creator record;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into c from public.challenges where id = p_challenge_id;
  if not found then
    return null;
  end if;
  -- Same visibility the table's own policy enforces (this function bypasses RLS)
  if not (c.is_public or c.creator_id = v_uid
          or exists (select 1 from public.challenge_participants x where x.challenge_id = c.id and x.user_id = v_uid)) then
    return null;
  end if;

  select count(*),
         count(*) filter (where p.completed_at is not null or p.status = 'completed'),
         coalesce(avg(least(100, 100.0 * coalesce(p.current_progress, 0) / nullif(c.target_value, 0))), 0)
    into v_participants, v_completed, v_avg
  from public.challenge_participants p where p.challenge_id = c.id;

  if c.kind = 'app_update' then
    select count(*) into v_updated
    from public.challenge_participants p
    join public.user_app_versions v on v.user_id = p.user_id
    where p.challenge_id = c.id
      and (c.required_platform is null or v.platform = c.required_platform)
      and (c.min_app_version is null or public.semver_cmp(v.app_version, c.min_app_version) >= 0);
  end if;

  -- Ranked list: finished first (earliest finish wins), then by progress, then earliest to join
  select coalesce(jsonb_agg(row_to_json(t) order by t.rank), '[]'::jsonb) into v_board
  from (
    select row_number() over (
             order by (p.completed_at is not null or p.status = 'completed') desc,
                      case when c.kind = 'app_update' then p.reward_claimed_at else p.completed_at end asc nulls last,
                      coalesce(p.current_progress, 0) desc, p.joined_at asc)::int as rank,
           p.user_id,
           coalesce(pr.display_name, 'Anonymous') as display_name,
           pr.avatar_url,
           coalesce(p.current_progress, 0) as progress,
           least(100, round(100.0 * coalesce(p.current_progress, 0) / nullif(c.target_value, 0)))::int as pct,
           (p.completed_at is not null or p.status = 'completed') as completed,
           (p.user_id = v_uid) as is_me
    from public.challenge_participants p
    left join public.profiles pr on pr.user_id = p.user_id
    where p.challenge_id = c.id
    order by 1
    limit 25
  ) t;

  select app_version, platform into v_ver, v_plat from public.user_app_versions where user_id = v_uid;
  select jsonb_build_object(
           'joined', true,
           'progress', coalesce(p.current_progress, 0),
           'pct', least(100, round(100.0 * coalesce(p.current_progress, 0) / nullif(c.target_value, 0)))::int,
           'completed', (p.completed_at is not null or p.status = 'completed'),
           -- 'claimed' = the reward was actually collected: for update Gates that is
           -- reward_claimed_at, for ordinary Gates claim_challenge_reward sets status='completed'
           'claimed', (p.reward_claimed_at is not null or p.status = 'completed'),
           'joined_at', p.joined_at)
    into v_me
  from public.challenge_participants p where p.challenge_id = c.id and p.user_id = v_uid;
  v_me := coalesce(v_me, jsonb_build_object('joined', false, 'progress', 0, 'pct', 0, 'completed', false, 'claimed', false));

  select coalesce(display_name, 'Anonymous') as display_name, avatar_url into v_creator
  from public.profiles where user_id = c.creator_id;

  return jsonb_build_object(
    'challenge', jsonb_build_object(
      'id', c.id, 'title', c.title, 'description', c.description,
      'challenge_type', c.challenge_type, 'target_value', c.target_value,
      'start_date', c.start_date, 'end_date', c.end_date,
      'days_left', greatest(0, c.end_date - current_date),
      'ended', current_date > c.end_date,
      'reward_xp', coalesce(c.reward_xp, 0),
      'is_public', c.is_public, 'share_code', c.share_code,
      'is_creator', c.creator_id = v_uid,
      'creator_name', v_creator.display_name, 'creator_avatar', v_creator.avatar_url,
      'kind', c.kind, 'reward_pool', c.reward_pool, 'reward_per_user', c.reward_per_user,
      'rewards_paid', c.rewards_paid, 'min_app_version', c.min_app_version,
      'required_platform', c.required_platform),
    'stats', jsonb_build_object(
      'participants', v_participants,
      'completed', v_completed,
      'in_progress', v_participants - v_completed,
      'avg_pct', round(v_avg)::int,
      'updated', v_updated,
      'slots_left', case when c.kind = 'app_update' and coalesce(c.reward_per_user, 0) > 0
                         then greatest(0, (c.reward_pool - c.rewards_paid) / c.reward_per_user) end),
    'board', v_board,
    'me', v_me,
    'my_app', jsonb_build_object('version', v_ver, 'platform', v_plat,
      'meets_requirement', v_ver is not null
        and (c.required_platform is null or v_plat = c.required_platform)
        and (c.min_app_version is null or public.semver_cmp(v_ver, c.min_app_version) >= 0))
  );
end;
$$;
revoke all on function public.gate_details(uuid) from public, anon;
grant execute on function public.gate_details(uuid) to authenticated;
