-- Security audit hardening. Everything here is backward compatible with the
-- app builds already installed (they only ever send pending requests, upload
-- under their own folder, and use text well inside these limits).

-- ── 1. Friends: nobody can force a friendship ───────────────────────────────
-- Before: INSERT only checked user_id = me, so a row could be created already
-- 'accepted'; UPDATE let EITHER party change anything, so a requester could
-- accept their own request. Now: requests start pending, only the RECIPIENT can
-- accept/decline, and the two user ids can never be rewritten.
drop policy if exists "Users send requests" on public.friends;
create policy "Users send requests" on public.friends for insert to authenticated
  with check (auth.uid() = user_id and user_id <> friend_id and coalesce(status, 'pending') = 'pending');

drop policy if exists "Users update requests" on public.friends;
create policy "Users update requests" on public.friends for update to authenticated
  using (auth.uid() = friend_id)
  with check (auth.uid() = friend_id and status in ('accepted', 'declined'));

create or replace function public.freeze_friend_ids()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.user_id is distinct from old.user_id or new.friend_id is distinct from old.friend_id) then
    raise exception 'friendship participants cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists freeze_friend_ids on public.friends;
create trigger freeze_friend_ids before update on public.friends
  for each row execute function public.freeze_friend_ids();

-- One row per pair regardless of direction (verified: no duplicates exist).
create unique index if not exists friends_pair_key
  on public.friends (least(user_id, friend_id), greatest(user_id, friend_id));

-- ── 2. Storage: size + type limits, remove the loose duplicate policies ─────
-- Both public buckets accepted any file of any size from any signed-in user.
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif']
  where id = 'avatars';
update storage.buckets set file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp']
  where id = 'food-photos';

-- These checked only "owner = me", not the folder, so a user could drop files
-- into another user's avatar folder. The folder-scoped policies stay.
drop policy if exists "Avatar Upload" on storage.objects;
drop policy if exists "Avatar Update" on storage.objects;

-- ── 3. Length limits on everything other users get to see ───────────────────
-- NOT VALID: enforced for all new/changed rows without rescanning old ones.
alter table public.profiles          add constraint profiles_display_name_len  check (char_length(display_name) <= 40) not valid;
alter table public.workouts          add constraint workouts_title_len         check (char_length(title) <= 100) not valid;
alter table public.workouts          add constraint workouts_description_len   check (char_length(description) <= 2000) not valid;
alter table public.challenges        add constraint challenges_title_len       check (char_length(title) <= 60) not valid;
alter table public.challenges        add constraint challenges_description_len check (char_length(description) <= 300) not valid;
alter table public.custom_workouts   add constraint custom_workouts_name_len   check (char_length(name) <= 100) not valid;
alter table public.custom_workouts   add constraint custom_workouts_desc_len   check (char_length(description) <= 2000) not valid;
alter table public.shared_workouts   add constraint shared_workouts_msg_len    check (char_length(message) <= 280) not valid;
alter table public.food_logs         add constraint food_logs_notes_len        check (char_length(notes) <= 500) not valid;
alter table public.body_measurements add constraint body_measurements_notes_len check (char_length(notes) <= 500) not valid;

-- ── 4. SECURITY DEFINER hygiene ─────────────────────────────────────────────
alter function public.claim_challenge_reward(uuid) set search_path = public;
alter function public.handle_new_user() set search_path = public;
alter function public.handle_new_user_streak() set search_path = public;
-- Trigger-only functions: nobody should be able to call them over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_user_streak() from public, anon, authenticated;
revoke execute on function public.check_ss_eligibility() from public, anon;
revoke execute on function public.claim_challenge_reward(uuid) from public, anon;
