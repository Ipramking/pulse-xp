-- PULSE XP COMPLETE SCHEMA (Fresh Start - V2)
-- Run this in the SQL Editor of your NEW Supabase Project

-- ============================================
-- 1. PROFILES (User Settings & Preferences)
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) NOT NULL UNIQUE,
    display_name TEXT,
    avatar_url TEXT,
    fitness_level TEXT DEFAULT 'beginner',
    workout_goal TEXT DEFAULT 'general_fitness',
    workout_location TEXT DEFAULT 'home',
    preferred_days INTEGER[] DEFAULT '{1,2,3,4,5}',
    default_rest_time INTEGER DEFAULT 60,
    audio_coaching_enabled BOOLEAN DEFAULT true,
    auto_adjust_difficulty BOOLEAN DEFAULT true,
    recovery_bias BOOLEAN DEFAULT false,
    tutorial_completed BOOLEAN DEFAULT false,
    onboarding_completed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name) 
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'display_name', '')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created 
  AFTER INSERT ON auth.users 
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ============================================
-- 1.5 STORAGE (Avatars)
-- ============================================
-- Note: Storage buckets are usually created via API/Dashboard, but we can try to insert if storage schema exists.
-- Providing SQL to create policies at minimum. 
-- INSTRUCTION: Manually create a public bucket named 'avatars' in Supabase Dashboard -> Storage on new project.

-- Policies for 'avatars' bucket (assuming it exists)
BEGIN;
  -- Allow public access to avatars
  INSERT INTO storage.buckets (id, name, public) 
  VALUES ('avatars', 'avatars', true)
  ON CONFLICT (id) DO NOTHING;

  -- Policy: Anyone can view avatars
  DROP POLICY IF EXISTS "Avatar Public View" ON storage.objects;
  CREATE POLICY "Avatar Public View" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');

  -- Policy: Users can upload their own avatar
  DROP POLICY IF EXISTS "Avatar Upload" ON storage.objects;
  CREATE POLICY "Avatar Upload" ON storage.objects FOR INSERT WITH CHECK (
      bucket_id = 'avatars' AND auth.uid() = owner
  );

  -- Policy: Users can update their own avatar
  DROP POLICY IF EXISTS "Avatar Update" ON storage.objects;
  CREATE POLICY "Avatar Update" ON storage.objects FOR UPDATE USING (
      bucket_id = 'avatars' AND auth.uid() = owner
  );
COMMIT;


-- ============================================
-- 2. EXERCISE MEDIA (GIFs & Instructions)
-- ============================================
CREATE TABLE IF NOT EXISTS public.exercise_media (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    exercise_name TEXT NOT NULL,
    muscle_group TEXT,
    difficulty TEXT,
    gif_url TEXT,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.exercise_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read exercises" ON public.exercise_media;
CREATE POLICY "Public read exercises" ON public.exercise_media FOR SELECT USING (true);


-- ============================================
-- 3. WORKOUTS (Generated Plans)
-- ============================================
CREATE TABLE IF NOT EXISTS public.workouts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    exercises JSONB NOT NULL,
    duration_minutes INTEGER,
    difficulty TEXT,
    scheduled_for DATE NOT NULL,
    time_slot TEXT CHECK (time_slot IN ('morning', 'afternoon', 'night')),
    is_completed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users CRUD own workouts" ON public.workouts;
CREATE POLICY "Users CRUD own workouts" ON public.workouts FOR ALL USING (auth.uid() = user_id);


-- ============================================
-- 4. WORKOUT HISTORY (Stats & Logs)
-- ============================================
CREATE TABLE IF NOT EXISTS public.workout_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    workout_id UUID REFERENCES public.workouts(id),
    completed_at TIMESTAMPTZ DEFAULT now(),
    duration_seconds INTEGER,
    xp_earned INTEGER,
    exercises_completed INTEGER,
    total_exercises INTEGER,
    time_slot TEXT
);

ALTER TABLE public.workout_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users CRUD history" ON public.workout_history;
CREATE POLICY "Users view all history" ON public.workout_history FOR SELECT USING (true); -- Allow all users to view for leaderboard
CREATE POLICY "Users modify own history" ON public.workout_history FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own history" ON public.workout_history FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own history" ON public.workout_history FOR DELETE USING (auth.uid() = user_id);


-- ============================================
-- 5. STREAKS & PROGRESSION
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_streaks (
    user_id UUID REFERENCES auth.users(id) PRIMARY KEY,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_workout_date DATE,
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view streak" ON public.user_streaks;
CREATE POLICY "Users view streak" ON public.user_streaks FOR SELECT USING (true); -- Allow all users to view for leaderboard

DROP POLICY IF EXISTS "Users update streak" ON public.user_streaks;
CREATE POLICY "Users update streak" ON public.user_streaks FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert streak" ON public.user_streaks;
CREATE POLICY "Users insert streak" ON public.user_streaks FOR INSERT WITH CHECK (auth.uid() = user_id);


CREATE TABLE IF NOT EXISTS public.user_progression (
    user_id UUID REFERENCES auth.users(id) PRIMARY KEY,
    total_xp INTEGER DEFAULT 0,
    current_level INTEGER DEFAULT 1,
    xp_to_next_level INTEGER DEFAULT 100
);

ALTER TABLE public.user_progression ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view progression" ON public.user_progression;
CREATE POLICY "Users view progression" ON public.user_progression FOR SELECT USING (true); -- Allow all authenticated users to view for leaderboard

DROP POLICY IF EXISTS "Users update progression" ON public.user_progression;
CREATE POLICY "Users update progression" ON public.user_progression FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert progression" ON public.user_progression;
CREATE POLICY "Users insert progression" ON public.user_progression FOR INSERT WITH CHECK (auth.uid() = user_id);


-- ============================================
-- 6. CUSTOM WORKOUTS & BODY MEASUREMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.custom_workouts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
    estimated_duration INTEGER,
    difficulty TEXT DEFAULT 'intermediate',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.custom_workouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own custom workouts" ON public.custom_workouts;
CREATE POLICY "Users view own custom workouts" ON public.custom_workouts FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users create custom workouts" ON public.custom_workouts;
CREATE POLICY "Users create custom workouts" ON public.custom_workouts FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update custom workouts" ON public.custom_workouts;
CREATE POLICY "Users update custom workouts" ON public.custom_workouts FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete custom workouts" ON public.custom_workouts;
CREATE POLICY "Users delete custom workouts" ON public.custom_workouts FOR DELETE USING (auth.uid() = user_id);


CREATE TABLE IF NOT EXISTS public.body_measurements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    measured_at TIMESTAMPTZ DEFAULT now(),
    weight DECIMAL(5,2),
    body_fat_percentage DECIMAL(4,1),
    measurements JSONB DEFAULT '{}'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own measurements" ON public.body_measurements;
CREATE POLICY "Users view own measurements" ON public.body_measurements FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users create measurements" ON public.body_measurements;
CREATE POLICY "Users create measurements" ON public.body_measurements FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update measurements" ON public.body_measurements;
CREATE POLICY "Users update measurements" ON public.body_measurements FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete measurements" ON public.body_measurements;
CREATE POLICY "Users delete measurements" ON public.body_measurements FOR DELETE USING (auth.uid() = user_id);


-- ============================================
-- 7. CHALLENGES & PARTICIPANTS
-- ============================================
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
    share_code TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view public challenges" ON public.challenges;
CREATE POLICY "Users view public challenges" ON public.challenges FOR SELECT USING (is_public = true OR auth.uid() = creator_id);

DROP POLICY IF EXISTS "Users create challenges" ON public.challenges;
CREATE POLICY "Users create challenges" ON public.challenges FOR INSERT WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Users update own challenges" ON public.challenges;
CREATE POLICY "Users update own challenges" ON public.challenges FOR UPDATE USING (auth.uid() = creator_id);


CREATE TABLE IF NOT EXISTS public.challenge_participants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    challenge_id UUID REFERENCES public.challenges(id),
    current_progress INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active',
    joined_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ
);

ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own participation" ON public.challenge_participants;
CREATE POLICY "Users view own participation" ON public.challenge_participants FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users join challenges" ON public.challenge_participants;
CREATE POLICY "Users join challenges" ON public.challenge_participants FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own participation" ON public.challenge_participants;
CREATE POLICY "Users update own participation" ON public.challenge_participants FOR UPDATE USING (auth.uid() = user_id);


-- ============================================
-- 8. RPC: Award XP (Secure logic)
-- ============================================
CREATE OR REPLACE FUNCTION award_xp(p_user_id UUID, p_xp_amount INTEGER)
RETURNS TABLE (
  new_total_xp INTEGER,
  new_level INTEGER,
  xp_to_next INTEGER,
  leveled_up BOOLEAN
) AS $$
DECLARE
  v_current_xp INTEGER;
  v_current_level INTEGER;
  v_new_level INTEGER;
  v_xp_for_next_level INTEGER;
  v_leveled_up BOOLEAN := false;
BEGIN
  -- Get or create progression
  SELECT total_xp, current_level INTO v_current_xp, v_current_level
  FROM public.user_progression WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    INSERT INTO public.user_progression (user_id, total_xp, current_level)
    VALUES (p_user_id, 0, 1)
    RETURNING total_xp, current_level INTO v_current_xp, v_current_level;
  END IF;

  -- Add XP
  v_current_xp := v_current_xp + p_xp_amount;
  
  -- Calculate new level based on total XP
  -- Level formula: Each level requires 100 * (level^1.5) XP
  -- Level 1->2: 100 XP
  -- Level 2->3: ~282 XP total (100 + 182)
  -- Level 3->4: ~620 XP total (282 + 338)
  v_new_level := 1;
  DECLARE
    v_xp_threshold INTEGER := 0;
    v_next_threshold INTEGER := 100;
  BEGIN
    WHILE v_current_xp >= v_next_threshold LOOP
      v_new_level := v_new_level + 1;
      v_xp_threshold := v_next_threshold;
      v_next_threshold := v_xp_threshold + FLOOR(100 * POWER(v_new_level, 1.5));
    END LOOP;
    
    -- XP needed for NEXT level
    v_xp_for_next_level := v_next_threshold - v_xp_threshold;
  END;

  -- Check if leveled up
  IF v_new_level > v_current_level THEN
    v_leveled_up := true;
  END IF;

  -- Update progression
  UPDATE public.user_progression
  SET 
    total_xp = v_current_xp,
    current_level = v_new_level,
    xp_to_next_level = v_xp_for_next_level
  WHERE user_id = p_user_id;

  RETURN QUERY SELECT v_current_xp, v_new_level, v_xp_for_next_level, v_leveled_up;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================
-- 9. SEED DATA (Sample Exercises)
-- ============================================
INSERT INTO public.exercise_media (exercise_name, difficulty, gif_url) VALUES 
('Push Up', 'Beginner', 'https://media.giphy.com/media/5t9IcSiV6fW68XyX8q/giphy.gif'),
('Squat', 'Beginner', 'https://media.giphy.com/media/1qfhjM8Zc6w6i5q5v6/giphy.gif'),
('Plank', 'Intermediate', 'https://media.giphy.com/media/3o7TKs4x94y90hRuXm/giphy.gif'),
('Burpee', 'Advanced', 'https://media.giphy.com/media/26BRy4hL6iY7Z9xXa/giphy.gif'),
('Lunge', 'Beginner', 'https://media.giphy.com/media/26BRL7YrutHKsPtGs/giphy.gif'),
('Mountain Climber', 'Intermediate', 'https://media.giphy.com/media/3o7TKwy54m4ga93pVm/giphy.gif'),
('Jumping Jack', 'Beginner', 'https://media.giphy.com/media/3o7TKrErqgUOqSJqbw/giphy.gif')
ON CONFLICT DO NOTHING;


-- ============================================
-- 10. USER ACHIEVEMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_achievements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    achievement_id TEXT NOT NULL,
    unlocked_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own achievements" ON public.user_achievements;
CREATE POLICY "Users view own achievements" ON public.user_achievements FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own achievements" ON public.user_achievements;
CREATE POLICY "Users insert own achievements" ON public.user_achievements FOR INSERT WITH CHECK (auth.uid() = user_id);


-- ============================================
-- 11. FRIENDS
-- ============================================
CREATE TABLE IF NOT EXISTS public.friends (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    friend_id UUID REFERENCES auth.users(id) NOT NULL,
    status TEXT DEFAULT 'pending', 
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own friends" ON public.friends;
CREATE POLICY "Users view own friends" ON public.friends FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);

DROP POLICY IF EXISTS "Users manage friends" ON public.friends;
CREATE POLICY "Users manage friends" ON public.friends FOR ALL USING (auth.uid() = user_id);


-- ============================================
-- 12. PUSH SUBSCRIPTIONS
-- ============================================
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    endpoint TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users view own subscriptions" ON public.push_subscriptions FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users manage subscriptions" ON public.push_subscriptions FOR ALL USING (auth.uid() = user_id);


-- ============================================
-- 13. SHARED WORKOUTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.shared_workouts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    workout_history_id UUID REFERENCES public.workout_history(id),
    share_code TEXT NOT NULL UNIQUE,
    workout_title TEXT,
    duration_seconds INTEGER,
    exercises_completed INTEGER,
    xp_earned INTEGER,
    message TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.shared_workouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public view shared workouts" ON public.shared_workouts;
CREATE POLICY "Public view shared workouts" ON public.shared_workouts FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users create shared workouts" ON public.shared_workouts;
CREATE POLICY "Users create shared workouts" ON public.shared_workouts FOR INSERT WITH CHECK (auth.uid() = user_id);
