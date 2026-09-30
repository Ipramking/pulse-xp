-- Fixes the "can join the same gate over and over" bug: joinChallenge()
-- does a plain insert with no uniqueness check, and there was no DB
-- constraint stopping it - confirmed real duplicate rows already exist
-- (same user, same challenge). This dedupes first (keeping whichever row
-- has the most progress / is completed, then the earliest joined), then
-- adds the constraint so it can never happen again.
with ranked as (
  select
    id,
    row_number() over (
      partition by challenge_id, user_id
      order by (completed_at is not null) desc, current_progress desc, joined_at asc
    ) as rn
  from public.challenge_participants
)
delete from public.challenge_participants
where id in (select id from ranked where rn > 1);

alter table public.challenge_participants
  add constraint challenge_participants_challenge_user_key unique (challenge_id, user_id);
