-- Diagnostic Check for Reported Bugs
-- 1. Check if 'challenges' table exists
SELECT to_regclass('public.challenges') as challenges_table_exists;

-- 2. Check row counts for key tables
SELECT 'exercises' as table_name, count(*) FROM public.exercises
UNION ALL
SELECT 'workouts', count(*) FROM public.workouts
UNION ALL
SELECT 'workout_history', count(*) FROM public.workout_history
UNION ALL
SELECT 'body_measurements', count(*) FROM public.body_measurements;

-- 3. Check RLS policies for body_measurements (debug save failure)
SELECT tablename, policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'body_measurements';
