-- Add default_rest_time column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS default_rest_time INTEGER DEFAULT 30;

-- Add comment for clarity
COMMENT ON COLUMN public.profiles.default_rest_time IS 'Default rest time between sets in seconds';