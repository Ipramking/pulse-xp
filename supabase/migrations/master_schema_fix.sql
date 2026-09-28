-- MASTER SCHEMA FIX (V3 - Final)
-- Run this script in the Supabase Dashboard SQL Editor to fix all reported bugs.

-- 1. FIX EXERCISE SEARCH (Create 'exercise_media' table)
CREATE TABLE IF NOT EXISTS public.exercise_media (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    exercise_name TEXT NOT NULL,
    muscle_group TEXT,
    difficulty TEXT,
    gif_url TEXT,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Identify auth users for RLS
ALTER TABLE public.exercise_media ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read exercises
DROP POLICY IF EXISTS "Allow public read exercises" ON public.exercise_media;
CREATE POLICY "Allow public read exercises" ON public.exercise_media
    FOR SELECT USING (true);

-- Seed basic exercises so search isn't empty
-- First delete existing to avoid duplicates if re-running
DELETE FROM public.exercise_media;

INSERT INTO public.exercise_media (exercise_name, muscle_group, difficulty, gif_url)
VALUES 
    -- CHEST
    ('Push Up', 'Chest', 'Beginner', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/5t9IcSiV6fW68XyX8q/giphy.gif'),
    ('Wide Push Up', 'Chest', 'Intermediate', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/5t9IcSiV6fW68XyX8q/giphy.gif'),
    ('Diamond Push Up', 'Triceps', 'Advanced', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/5t9IcSiV6fW68XyX8q/giphy.gif'),
    ('Chest Dip', 'Chest', 'Intermediate', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRz-G2q-sE_aT8dY15q_xG_sF0e-1.gif'),
    ('Incline Push Up', 'Chest', 'Beginner', NULL),
    
    -- LEGS
    ('Bodyweight Squat', 'Legs', 'Beginner', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/1qfhjM8Zc6w6i5q5v6/giphy.gif'),
    ('Jump Squat', 'Legs', 'Intermediate', 'https://media.giphy.com/media/26BRL7YrutHKsPtGs/giphy.gif'),
    ('Lunge', 'Legs', 'Beginner', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/26BRL7YrutHKsPtGs/giphy.gif'),
    ('Reverse Lunge', 'Legs', 'Beginner', NULL),
    ('Bulgarian Split Squat', 'Legs', 'Advanced', NULL),
    ('Calf Raise', 'Calves', 'Beginner', NULL),
    ('Wall Sit', 'Legs', 'Beginner', NULL),
    ('Glute Bridge', 'Glutes', 'Beginner', NULL),
    
    -- CORE
    ('Plank', 'Core', 'Intermediate', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/3o7TKs4x94y90hRuXm/giphy.gif'),
    ('Crunch', 'Abs', 'Beginner', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/l2Sq5s2r3Y1k9j5C0/giphy.gif'),
    ('Leg Raise', 'Abs', 'Intermediate', NULL),
    ('Bicycle Crunch', 'Abs', 'Intermediate', NULL),
    ('Russian Twist', 'Abs', 'Intermediate', NULL),
    ('Mountain Climber', 'Core', 'Intermediate', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/3o7TKwy54m4ga93pVm/giphy.gif'),
    ('Flutter Kicks', 'Abs', 'Intermediate', NULL),
    ('Side Plank', 'Core', 'Intermediate', NULL),

    -- BACK
    ('Pull Up', 'Back', 'Advanced', NULL),
    ('Chin Up', 'Back', 'Intermediate', NULL),
    ('Superman', 'Back', 'Beginner', NULL),
    ('Doorframe Row', 'Back', 'Beginner', NULL),

    -- CARDIO / FULL BODY
    ('Burpee', 'Full Body', 'Advanced', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/26BRy4hL6iY7Z9xXa/giphy.gif'),
    ('Jumping Jack', 'Cardio', 'Beginner', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODk4N2ZmZDM1ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzNmE4ZDM2ZWYzXiZjdD1z/3o7TKrErqgUOqSJqbw/giphy.gif'),
    ('High Knees', 'Cardio', 'Beginner', NULL),
    ('Box Jump', 'Legs', 'Advanced', NULL);


-- 2. FIX CHALLENGES ERROR (Create 'challenges' table)
CREATE TABLE IF NOT EXISTS public.challenges (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    creator_id UUID REFERENCES auth.users(id),
    title TEXT NOT NULL,
    description TEXT,
    challenge_type TEXT NOT NULL CHECK (challenge_type IN ('workouts', 'streak', 'xp', 'duration')),
    target_value INTEGER NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_public BOOLEAN DEFAULT false,
    share_code TEXT, -- Added missing column based on valid schema
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Add share_code if missing (idempotent check)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'challenges' AND column_name = 'share_code') THEN
        ALTER TABLE public.challenges ADD COLUMN share_code TEXT;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.challenge_participants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    challenge_id UUID REFERENCES public.challenges(id),
    current_progress INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active', -- active, completed, failed
    joined_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ
);

ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;

-- Challenge Policies
DROP POLICY IF EXISTS "Public read challenges" ON public.challenges;
DROP POLICY IF EXISTS "Auth create challenges" ON public.challenges;
DROP POLICY IF EXISTS "Creator delete challenges" ON public.challenges;

CREATE POLICY "Public read challenges" ON public.challenges
    FOR SELECT USING (is_public = true OR auth.uid() = creator_id);
CREATE POLICY "Auth create challenges" ON public.challenges
    FOR INSERT WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Creator delete challenges" ON public.challenges
    FOR DELETE USING (auth.uid() = creator_id);

-- User Challenge Policies
DROP POLICY IF EXISTS "Auth view user challenges" ON public.challenge_participants;
DROP POLICY IF EXISTS "Auth join challenges" ON public.challenge_participants;
DROP POLICY IF EXISTS "Auth update progress" ON public.challenge_participants;
DROP POLICY IF EXISTS "Auth leave challenge" ON public.challenge_participants;

CREATE POLICY "Auth view user challenges" ON public.challenge_participants
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Auth join challenges" ON public.challenge_participants
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Auth update progress" ON public.challenge_participants
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Auth leave challenge" ON public.challenge_participants
    FOR DELETE USING (auth.uid() = user_id);


-- 3. FIX BODY TRACKING (Ensure table and RLS)
CREATE TABLE IF NOT EXISTS public.body_measurements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    weight NUMERIC,
    body_fat_percentage NUMERIC,
    measurements JSONB, -- chest, waist, etc.
    notes TEXT,
    measured_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;

-- DROP existing policies to completely fix permissions
DROP POLICY IF EXISTS "Users can insert own measurements" ON public.body_measurements;
DROP POLICY IF EXISTS "Users can view own measurements" ON public.body_measurements;
DROP POLICY IF EXISTS "Users can update own measurements" ON public.body_measurements;

-- CREATE fresh policies
CREATE POLICY "Users can insert own measurements" ON public.body_measurements
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own measurements" ON public.body_measurements
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own measurements" ON public.body_measurements
    FOR UPDATE USING (auth.uid() = user_id);


-- 4. FIX WORKOUT HISTORY & STATS
-- Ensure workout_history exists for stats calculation
CREATE TABLE IF NOT EXISTS public.workout_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    workout_id UUID REFERENCES public.workouts(id),
    completed_at TIMESTAMPTZ DEFAULT now(),
    duration_seconds INTEGER, -- Changed to seconds to match code usage
    xp_earned INTEGER,
    exercises_completed INTEGER,
    total_exercises INTEGER,
    time_slot TEXT
);

ALTER TABLE public.workout_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Auth insert workout history" ON public.workout_history;
DROP POLICY IF EXISTS "Auth view own history" ON public.workout_history;

CREATE POLICY "Auth insert workout history" ON public.workout_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Auth view own history" ON public.workout_history
    FOR SELECT USING (auth.uid() = user_id);

-- 5. FIX CUSTOM WORKOUTS (Make sure table exists)
CREATE TABLE IF NOT EXISTS public.custom_workouts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    name TEXT NOT NULL,
    description TEXT,
    exercises JSONB,
    estimated_duration INTEGER,
    difficulty TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.custom_workouts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Auth CRUD custom workouts" ON public.custom_workouts;
CREATE POLICY "Auth CRUD custom workouts" ON public.custom_workouts
    FOR ALL USING (auth.uid() = user_id);
