-- Create time_slot enum
CREATE TYPE public.time_slot_type AS ENUM ('morning', 'afternoon', 'night');

-- Create user_progression table
CREATE TABLE public.user_progression (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  total_xp INTEGER NOT NULL DEFAULT 0,
  current_level INTEGER NOT NULL DEFAULT 1,
  xp_to_next_level INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_progression ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_progression
CREATE POLICY "Users can view their own progression"
ON public.user_progression
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own progression"
ON public.user_progression
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own progression"
ON public.user_progression
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Add columns to workouts table
ALTER TABLE public.workouts 
ADD COLUMN time_slot time_slot_type DEFAULT 'morning',
ADD COLUMN is_completed BOOLEAN DEFAULT false,
ADD COLUMN is_rest_day BOOLEAN DEFAULT false;

-- Add xp_earned to workout_history
ALTER TABLE public.workout_history
ADD COLUMN xp_earned INTEGER DEFAULT 0,
ADD COLUMN time_slot time_slot_type DEFAULT 'morning';

-- Update trigger for user_progression
CREATE TRIGGER update_user_progression_updated_at
BEFORE UPDATE ON public.user_progression
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Update handle_new_user to also create user_progression
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'display_name');
  
  INSERT INTO public.user_streaks (user_id)
  VALUES (NEW.id);
  
  INSERT INTO public.user_progression (user_id)
  VALUES (NEW.id);
  
  RETURN NEW;
END;
$$;

-- Function to calculate XP needed for a level
CREATE OR REPLACE FUNCTION public.calculate_xp_for_level(level INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN FLOOR(100 * POWER(level, 1.5))::INTEGER;
END;
$$;

-- Function to award XP and handle leveling
CREATE OR REPLACE FUNCTION public.award_xp(
  p_user_id UUID,
  p_xp_amount INTEGER
)
RETURNS TABLE(new_total_xp INTEGER, new_level INTEGER, leveled_up BOOLEAN, xp_to_next INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_current_xp INTEGER;
  v_current_level INTEGER;
  v_new_xp INTEGER;
  v_new_level INTEGER;
  v_xp_needed INTEGER;
  v_leveled_up BOOLEAN := false;
BEGIN
  -- Get current progression
  SELECT total_xp, current_level INTO v_current_xp, v_current_level
  FROM public.user_progression
  WHERE user_id = p_user_id;
  
  -- If no progression exists, create one
  IF v_current_xp IS NULL THEN
    INSERT INTO public.user_progression (user_id, total_xp, current_level, xp_to_next_level)
    VALUES (p_user_id, 0, 1, 100);
    v_current_xp := 0;
    v_current_level := 1;
  END IF;
  
  -- Calculate new XP
  v_new_xp := v_current_xp + p_xp_amount;
  v_new_level := v_current_level;
  
  -- Check for level ups
  LOOP
    v_xp_needed := public.calculate_xp_for_level(v_new_level);
    EXIT WHEN v_new_xp < v_xp_needed;
    v_new_xp := v_new_xp - v_xp_needed;
    v_new_level := v_new_level + 1;
    v_leveled_up := true;
  END LOOP;
  
  -- Update progression
  UPDATE public.user_progression
  SET 
    total_xp = v_current_xp + p_xp_amount,
    current_level = v_new_level,
    xp_to_next_level = public.calculate_xp_for_level(v_new_level),
    updated_at = now()
  WHERE user_id = p_user_id;
  
  -- Return results
  new_total_xp := v_current_xp + p_xp_amount;
  new_level := v_new_level;
  leveled_up := v_leveled_up;
  xp_to_next := public.calculate_xp_for_level(v_new_level);
  
  RETURN NEXT;
END;
$$;