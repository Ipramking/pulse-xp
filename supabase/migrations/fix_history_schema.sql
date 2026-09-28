DO $$ 
BEGIN
    -- Fix missing column in workout_history
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workout_history' AND column_name='xp_earned') THEN
        ALTER TABLE public.workout_history ADD COLUMN xp_earned INTEGER DEFAULT 0;
    END IF;

    -- Ensure RLS policies exist
    DROP POLICY IF EXISTS "Users can insert their own history" ON public.workout_history;
    CREATE POLICY "Users can insert their own history" ON public.workout_history FOR INSERT WITH CHECK (auth.uid() = user_id);

    DROP POLICY IF EXISTS "Users can update their own history" ON public.workout_history;
    CREATE POLICY "Users can update their own history" ON public.workout_history FOR UPDATE USING (auth.uid() = user_id);
END $$;
