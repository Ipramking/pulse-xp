-- Several SELECT policies were scoped to the `public` Postgres role, which in
-- Supabase includes the `anon` role - meaning anyone with the (necessarily
-- public, bundle-embedded) anon key could read this data with no account at
-- all. The app's own client only ever reads these tables while authenticated
-- (friends list, leaderboard), so restricting to `authenticated` has zero
-- functional impact while closing off anonymous scraping.
--
-- exercise_media and shared_workouts are intentionally left public: exercise
-- tutorials are reference content with no user data, and shared_workouts
-- exists specifically to power public share links.

ALTER POLICY "Users view all profiles" ON public.profiles TO authenticated;
ALTER POLICY "Users view all history" ON public.workout_history TO authenticated;
ALTER POLICY "Users view progression" ON public.user_progression TO authenticated;
ALTER POLICY "Users view streak" ON public.user_streaks TO authenticated;
ALTER POLICY "Users view all participants" ON public.challenge_participants TO authenticated;
