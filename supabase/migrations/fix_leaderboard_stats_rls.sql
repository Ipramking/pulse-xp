-- Fix Leaderboard Stats RLS
-- Run this to allow workout counts and streaks to show for all users

-- Allow all users to view workout history (for leaderboard stats)
DROP POLICY IF EXISTS "Users CRUD history" ON public.workout_history;
DROP POLICY IF EXISTS "Users view all history" ON public.workout_history;
DROP POLICY IF EXISTS "Users modify own history" ON public.workout_history;
DROP POLICY IF EXISTS "Users update own history" ON public.workout_history;
DROP POLICY IF EXISTS "Users delete own history" ON public.workout_history;

CREATE POLICY "Users view all history" ON public.workout_history 
FOR SELECT USING (true); -- Allow all users to view for leaderboard

CREATE POLICY "Users modify own history" ON public.workout_history 
FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own history" ON public.workout_history 
FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users delete own history" ON public.workout_history 
FOR DELETE USING (auth.uid() = user_id);

-- Allow all users to view streaks (for leaderboard)
DROP POLICY IF EXISTS "Users view streak" ON public.user_streaks;
CREATE POLICY "Users view streak" ON public.user_streaks 
FOR SELECT USING (true); -- Allow all users to view for leaderboard
