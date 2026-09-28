-- ==========================================
-- MISSING TABLES MIGRATION
-- ==========================================

-- 10. USER ACHIEVEMENTS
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


-- 11. FRIENDS
CREATE TABLE IF NOT EXISTS public.friends (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    friend_id UUID REFERENCES auth.users(id) NOT NULL,
    status TEXT DEFAULT 'pending', -- pending, accepted, blocked
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own friends" ON public.friends;
CREATE POLICY "Users view own friends" ON public.friends FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);

DROP POLICY IF EXISTS "Users manage friends" ON public.friends;
CREATE POLICY "Users manage friends" ON public.friends FOR ALL USING (auth.uid() = user_id);


-- 12. PUSH SUBSCRIPTIONS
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


-- 13. SHARED WORKOUTS
CREATE TABLE IF NOT EXISTS public.shared_workouts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) NOT NULL, -- Who shared it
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

