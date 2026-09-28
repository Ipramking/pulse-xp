-- RESET USER DATA
-- WARNING: THIS WILL DELETE ALL DATA FOR THE CURRENT USER
-- Run this in Supabase SQL Editor

-- You can either hardcode a specific UUID:
-- OR use auth.uid() if running via an RLS-enabled context (like a function call from the app)

-- Since we are running in SQL Editor (admin mode), we can't use auth.uid() directly for "current user".
-- OPTION 1: Delete ALL data (for development reset)
-- DELETE FROM public.workout_history;
-- DELETE FROM public.body_measurements;
-- DELETE FROM public.workouts;
-- DELETE FROM public.user_streaks;
-- DELETE FROM public.challenge_participants;
-- DELETE FROM public.challenges;
-- DELETE FROM public.custom_workouts;
-- DELETE FROM public.user_progression;

-- OPTION 2: Delete specific user data (Replace 'USER_UUID_HERE' with actua ID)
-- You can find your ID in the 'auth.users' table
-- DO $$ 
-- DECLARE 
--     target_user uuid := 'USER_UUID_HERE'; 
-- BEGIN
--     DELETE FROM public.workout_history WHERE user_id = target_user;
--     DELETE FROM public.body_measurements WHERE user_id = target_user;
--     DELETE FROM public.workouts WHERE user_id = target_user;
--     DELETE FROM public.user_streaks WHERE user_id = target_user;
--     DELETE FROM public.challenge_participants WHERE user_id = target_user;
--     DELETE FROM public.challenges WHERE creator_id = target_user;
--     DELETE FROM public.custom_workouts WHERE user_id = target_user;
--     DELETE FROM public.user_progression WHERE user_id = target_user;
-- END $$;

-- QUICK DEV RESET (Run this line to wipe EVERYTHING for EVERYONE if you are the only user)
TRUNCATE public.workout_history, public.body_measurements, public.workouts, public.user_streaks, public.challenge_participants, public.challenges, public.custom_workouts, public.user_progression RESTART IDENTITY CASCADE;

-- Re-seed essential data if needed (streaks, progression rows are usually created on demand)
