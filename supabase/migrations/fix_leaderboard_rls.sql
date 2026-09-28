-- Fix Leaderboard RLS Policy
-- Run this to allow all users to see progression data for leaderboard

DROP POLICY IF EXISTS "Users view progression" ON public.user_progression;
CREATE POLICY "Users view progression" ON public.user_progression 
FOR SELECT USING (true); -- Allow all authenticated users to view for leaderboard
