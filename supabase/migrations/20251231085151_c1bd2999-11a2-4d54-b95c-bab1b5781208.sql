-- Create user_achievements table for tracking unlocked achievements
CREATE TABLE public.user_achievements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  achievement_id TEXT NOT NULL,
  unlocked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, achievement_id)
);

-- Enable RLS
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own achievements"
  ON public.user_achievements
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own achievements"
  ON public.user_achievements
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Add tutorial_completed column to profiles
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS tutorial_completed BOOLEAN DEFAULT false;

-- Update default for preferred_days to Monday-Friday (1-5)
ALTER TABLE public.profiles 
  ALTER COLUMN preferred_days SET DEFAULT ARRAY[1, 2, 3, 4, 5];