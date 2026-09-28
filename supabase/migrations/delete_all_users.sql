-- ==========================================
-- SAFE CLEANUP SCRIPT (Resilient to missing tables)
-- ==========================================

DO $$ 
BEGIN
    -- 1. Attempt to truncate tables if they exist
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'user_achievements') THEN
        TRUNCATE TABLE public.user_achievements CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'user_streaks') THEN
        TRUNCATE TABLE public.user_streaks CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'user_progression') THEN
        TRUNCATE TABLE public.user_progression CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'workout_history') THEN
        TRUNCATE TABLE public.workout_history CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'workouts') THEN
        TRUNCATE TABLE public.workouts CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'challenge_participants') THEN
        TRUNCATE TABLE public.challenge_participants CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'challenges') THEN
        TRUNCATE TABLE public.challenges CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'custom_workouts') THEN
        TRUNCATE TABLE public.custom_workouts CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'body_measurements') THEN
        TRUNCATE TABLE public.body_measurements CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'friends') THEN
        TRUNCATE TABLE public.friends CASCADE;
    END IF;
    
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'push_subscriptions') THEN
        TRUNCATE TABLE public.push_subscriptions CASCADE;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'shared_workouts') THEN
        TRUNCATE TABLE public.shared_workouts CASCADE;
    END IF;
    
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'profiles') THEN
        -- Delete profiles manually to trigger strict cleanup
        DELETE FROM public.profiles;
    END IF;

END $$;

-- 2. Delete Users from Auth (Auth Schema)
-- This might still error if you don't have permissions, but the public data is gone now.
DELETE FROM auth.users;
