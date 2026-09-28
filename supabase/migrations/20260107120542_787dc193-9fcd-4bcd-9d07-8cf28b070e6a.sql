-- 1) Track challenge completion + prevent double XP awards
ALTER TABLE public.challenge_participants
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS xp_awarded BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_challenge_participants_user_id ON public.challenge_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_challenge_participants_challenge_id ON public.challenge_participants(challenge_id);

-- 2) Award a unified XP reward when a participant completes a challenge
-- Uses existing public.award_xp(p_user_id, p_xp_amount)
CREATE OR REPLACE FUNCTION public.award_challenge_xp_if_completed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target integer;
  v_reward integer := 100; -- unified reward XP
BEGIN
  -- Only act on updates/inserts that include progress changes
  IF NEW.challenge_id IS NULL OR NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT target_value INTO v_target
  FROM public.challenges
  WHERE id = NEW.challenge_id;

  IF v_target IS NULL THEN
    RETURN NEW;
  END IF;

  -- Mark completion
  IF NEW.current_progress IS NOT NULL AND NEW.current_progress >= v_target AND NEW.completed_at IS NULL THEN
    NEW.completed_at := now();
  END IF;

  -- Award XP once
  IF NEW.completed_at IS NOT NULL AND NEW.xp_awarded = false THEN
    PERFORM public.award_xp(NEW.user_id::text, v_reward);
    NEW.xp_awarded := true;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_award_challenge_xp_if_completed ON public.challenge_participants;
CREATE TRIGGER trg_award_challenge_xp_if_completed
BEFORE INSERT OR UPDATE OF current_progress
ON public.challenge_participants
FOR EACH ROW
EXECUTE FUNCTION public.award_challenge_xp_if_completed();

-- 3) Automatically update challenge progress when a workout is completed
-- For now: only 'workouts' challenge_type increments by +1 per workout_history insert.
CREATE OR REPLACE FUNCTION public.increment_challenge_progress_on_workout_history_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only apply if workout_history has a user_id
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Increment progress for active 'workouts' challenges the user has joined
  UPDATE public.challenge_participants cp
  SET current_progress = COALESCE(cp.current_progress, 0) + 1
  FROM public.challenges c
  WHERE cp.challenge_id = c.id
    AND cp.user_id = NEW.user_id
    AND c.challenge_type = 'workouts'
    AND CURRENT_DATE BETWEEN c.start_date AND c.end_date
    AND (cp.completed_at IS NULL);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_increment_challenge_progress_on_workout_history_insert ON public.workout_history;
CREATE TRIGGER trg_increment_challenge_progress_on_workout_history_insert
AFTER INSERT
ON public.workout_history
FOR EACH ROW
EXECUTE FUNCTION public.increment_challenge_progress_on_workout_history_insert();
