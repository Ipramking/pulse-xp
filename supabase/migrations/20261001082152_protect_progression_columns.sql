-- user_progression's UPDATE policy is "auth.uid() = user_id", so any signed-in
-- user could run update({ special_rank: 'SSS', total_xp: 999999 }) straight
-- from the client - defeating the admin-only SSS design and letting anyone
-- write their own XP/level onto the leaderboard.
--
-- Every legitimate change to these columns happens in a SECURITY DEFINER
-- function (award_xp, claim_challenge_reward, check_ss_eligibility - all
-- owned by postgres) or via the service role (admin-manage-sss). Inside those
-- current_user is NOT 'authenticated'/'anon', so this trigger only ever
-- blocks direct client writes. It is deliberately NOT security definer: that
-- would make current_user the owner and the check would never fire.
create or replace function public.protect_progression_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.special_rank is not null or new.total_xp <> 0 or new.current_level <> 1 then
        raise exception 'progression columns cannot be set directly' using errcode = '42501';
      end if;
    elsif new.special_rank is distinct from old.special_rank
       or new.total_xp is distinct from old.total_xp
       or new.current_level is distinct from old.current_level
       or new.xp_to_next_level is distinct from old.xp_to_next_level then
      raise exception 'progression columns cannot be changed directly' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_progression_columns on public.user_progression;
create trigger protect_progression_columns
  before insert or update on public.user_progression
  for each row execute function public.protect_progression_columns();
