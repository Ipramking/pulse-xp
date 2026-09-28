-- First, clean up existing duplicates (keep the first entry for each workout_id)
DELETE FROM workout_history a USING (
  SELECT MIN(completed_at) as min_completed, workout_id
  FROM workout_history
  WHERE workout_id IS NOT NULL
  GROUP BY workout_id
  HAVING COUNT(*) > 1
) b
WHERE a.workout_id = b.workout_id 
AND a.completed_at > b.min_completed;

-- Now add unique constraint to prevent future duplicate workout history entries
CREATE UNIQUE INDEX IF NOT EXISTS workout_history_workout_id_unique 
ON workout_history(workout_id) 
WHERE workout_id IS NOT NULL;