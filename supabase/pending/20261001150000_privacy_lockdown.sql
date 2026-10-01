-- PRIVACY LOCKDOWN. Apply together with the 1.9.0 web deploy (the app must
-- already read other users through public_profiles / get_shared_workout / signed
-- food-photo links, which the new build does).
--
-- Older builds degrade rather than break: leaderboards/friends show
-- "Anonymous"/no avatar, shared links need the web page, old food photos
-- don't render. Nobody loses data.

-- 1. Profiles: private fields (gender, calorie goal, equipment, timezone...) were
--    readable by every signed-in user. Others now only see public_profiles.
drop policy if exists "Users view all profiles" on public.profiles;
create policy "Users view own profile" on public.profiles for select to authenticated
  using (auth.uid() = user_id);

-- 2. Shared workouts: reachable only by their link code (get_shared_workout);
--    the table can no longer be listed by the public. Owners still see theirs.
drop policy if exists "Public view shared workouts" on public.shared_workouts;
create policy "Owners view their shares" on public.shared_workouts for select to authenticated
  using (auth.uid() = user_id);

-- 3. Food photos: private bucket; the app uses short-lived signed links.
--    Owners keep access through "Users manage own food photos".
update storage.buckets set public = false where id = 'food-photos';
drop policy if exists "Food photo public read" on storage.objects;

-- 4. Achievements are unlocked by complete_workout() only.
drop policy if exists "Users insert own achievements" on public.user_achievements;
