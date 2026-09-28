-- DIAGNOSTIC SCRIPT: Check Workout History & Policies
-- Run this in Supabase SQL Editor

-- 1. Check if table exists and has columns
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'workout_history';

-- 2. Check total row count (is data actually saving?)
SELECT count(*) as total_rows FROM public.workout_history;

-- 3. Check for recent entries by this user
-- Note: 'auth.uid()' works in RLS but not in raw SQL editor unless impersonating. 
-- We will just check if ANY recent data exists.
SELECT * FROM public.workout_history ORDER BY completed_at DESC LIMIT 5;

-- 4. Check Policies
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'workout_history';
