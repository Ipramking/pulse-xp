-- Add timezone column to profiles
ALTER TABLE public.profiles ADD COLUMN timezone TEXT DEFAULT 'UTC';

-- Create exercise_media table for GIFs/images
CREATE TABLE public.exercise_media (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exercise_name TEXT NOT NULL UNIQUE,
  gif_url TEXT,
  image_url TEXT,
  source TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.exercise_media ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read exercise media (it's reference data)
CREATE POLICY "Anyone can view exercise media"
ON public.exercise_media
FOR SELECT
USING (true);

-- Insert common exercises with GIF URLs from free sources
INSERT INTO public.exercise_media (exercise_name, gif_url, source) VALUES
-- Upper Body
('Push-ups', 'https://media.giphy.com/media/Kajzpc1U5NQNW/giphy.gif', 'giphy'),
('Push-Ups', 'https://media.giphy.com/media/Kajzpc1U5NQNW/giphy.gif', 'giphy'),
('Diamond Push-ups', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcHR4d2RtY2I4NXl4Z2VhMWJtaWJtdDByZWNtdHZrY2VudGZyMWFyZSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oriNPdeu2W1aelciY/giphy.gif', 'giphy'),
('Wide Push-ups', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNWFqMDF6bXRnOXpqeXl4d2twZnJ3cWl0aWFnbGlhcmxjOXBjZHR0ciZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o7bu3hxaeqgi9SJQk/giphy.gif', 'giphy'),
('Tricep Dips', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcnRtY3pqZ2R0bWN0aWN1ZHZpNnBiNnA4ZXJ6bHNjcXZtdXN6cWV4aCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlNQ03J5JxX6lva/giphy.gif', 'giphy'),
('Pike Push-ups', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaGV1Y2ZnZnVjNGRwZGxsNmd4cHRrNjVsaHJ5cHdtd3A2aHY0ZXFqcCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oriNPdeu2W1aelciY/giphy.gif', 'giphy'),
('Arm Circles', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMzRtNWtiNDh5cjB3NHl5Z3VtZHB0Z2xsMmRhdWR0NnJ0N3g5d2l1ZiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3vRaWAPakjiEVrLG/giphy.gif', 'giphy'),

-- Core
('Plank', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNTRzZTIybmJlOWRrcmYzbHMwNXBqZXRxdTJnazBhNW1qNnRjMnpsOCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT8qBff8cRRFf7k2u4/giphy.gif', 'giphy'),
('Side Plank', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNm9wMGFyZzF4eWdtbWFvdDVicXRqeHJ3OGt6b2x4NHRyZDBmOWg0eiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/26u6bLZB5Zv3uO4eY/giphy.gif', 'giphy'),
('Crunches', 'https://media.giphy.com/media/7YCC7CL9r7qjm/giphy.gif', 'giphy'),
('Bicycle Crunches', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZGNkMWg0aDI1OXJvdW5oeXB2OHo5YjBpenN0NGhvc3J5eXVnNnAxOSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/1qfDU4MJv9xoGtRKvh/giphy.gif', 'giphy'),
('Mountain Climbers', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2RxYTVmZWRwNXR0a3h4cTh3cWdmOWF5aWNheHYwcnN0YnRtdmNpeSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/5t9IcXiBCyw60XPpGu/giphy.gif', 'giphy'),
('Dead Bug', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYmhuN3U2dW5jNHV6dGMwdGl3ZGRiZjVmYTN5eXB4cWRlMnFkdGdlcSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlvU6gXTC7bxKkU/giphy.gif', 'giphy'),
('Russian Twists', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExbWNiMGptZ3cxMGZsYjB6ZTJhNWowdDJoMXI1dHRjdG5tdmUxZDV1ZiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT8qBvH1pAhtfSx0v6/giphy.gif', 'giphy'),
('Flutter Kicks', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaWl0YmFic2g4cWJoNXNrYmVmamcwdGE1ajh1OHBxbXJkOWJ4dHJxMCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3q2SaisWTeZnV9wk/giphy.gif', 'giphy'),
('Leg Raises', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExc3ZwdnR5Y3ZhZnVtbzVjejRyZzBrZ2J5N2sxNmphb2RlOXRtc3NhbiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT8qBff8cRRFf7k2u4/giphy.gif', 'giphy'),

-- Lower Body
('Squats', 'https://media.giphy.com/media/1qfKN8Dt0CRdCRxz9q/giphy.gif', 'giphy'),
('Bodyweight Squats', 'https://media.giphy.com/media/1qfKN8Dt0CRdCRxz9q/giphy.gif', 'giphy'),
('Jump Squats', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZjM0cjVyZnB0Zjd0N3g0d2M1c2xna2VxY3N1YjFnbnk1YWM3a3lnZiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3q2SaisWTeZnV9wk/giphy.gif', 'giphy'),
('Lunges', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcmlhZjIxdW95ZTV0cXNqbzkyY3ZqNGxjbGFnZ3dhZHM2dWc3NHl0cSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oriNQpM7Vp8WzW92M/giphy.gif', 'giphy'),
('Walking Lunges', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcmlhZjIxdW95ZTV0cXNqbzkyY3ZqNGxjbGFnZ3dhZHM2dWc3NHl0cSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oriNQpM7Vp8WzW92M/giphy.gif', 'giphy'),
('Reverse Lunges', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcmlhZjIxdW95ZTV0cXNqbzkyY3ZqNGxjbGFnZ3dhZHM2dWc3NHl0cSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oriNQpM7Vp8WzW92M/giphy.gif', 'giphy'),
('Glute Bridges', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaHZ3N2NpNWN5Y2FtaGdyNzJwbThveWF0YWJhZHQ3NHE5dGFtNXppdSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlPystfePnAI3G8/giphy.gif', 'giphy'),
('Calf Raises', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdnl6NnB6MnN5Y3VjdDJtb2VlMWR5bWRwNXRkMHRnOGp4Ym03OHBhNCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oKIPavRPgJYaNI97W/giphy.gif', 'giphy'),
('Wall Sit', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZ3FhNWZ5bzJ2OHFnMm1sbHlrMWl2MXVmZWx0bGkyZXFmYXo0NWZ0ZCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/26FxsQwgJyU4me9ig/giphy.gif', 'giphy'),
('Step-ups', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExeHZscGJ1cWZjbmEwZmRhbjF0YXBzbGNrcWVxMGFwcnV5NTlqeHpqNyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlPystfePnAI3G8/giphy.gif', 'giphy'),
('Donkey Kicks', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExanN1ZnE3dWUycGgwYXpiajB1eWg4dG1yZ3l3Z2x3bWR4NnQ0OGxlNSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oKIPavRPgJYaNI97W/giphy.gif', 'giphy'),
('Fire Hydrants', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExeW9rMG1qeGNiNGJ4cWVhNXBhcHRoaTV4cThhY3o1cXE1eTZpdnF0cyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlPystfePnAI3G8/giphy.gif', 'giphy'),

-- Cardio
('Jumping Jacks', 'https://media.giphy.com/media/jnXsHMUBcTW6gOuw0s/giphy.gif', 'giphy'),
('High Knees', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdmRrb3V2cHluNWluN3RxZWF5NWZ3YXBrYTl5ZDl1Y3ZwNGRxOXB4MCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3q2SaisWTeZnV9wk/giphy.gif', 'giphy'),
('Burpees', 'https://media.giphy.com/media/23hPPMRgPxbNBlPQe3/giphy.gif', 'giphy'),
('Butt Kicks', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdHhqbHYzZnN0N2VrY3BwdjN0YTlkcXIxMjZoZGRtd2Z1NDJmY2hyNCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oKIPavRPgJYaNI97W/giphy.gif', 'giphy'),
('Skaters', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExM21zMDFxMDQwNnVpODI3bjkyZzEzc3VucTB0aXFjNW05bXZra2xtZSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlPystfePnAI3G8/giphy.gif', 'giphy'),
('Box Jumps', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZ2tkemh1NjVmOGpmNnE4MjY0Z3l5dGk5dDhtYTVqbXkwYWVjdG1nNyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3q2SaisWTeZnV9wk/giphy.gif', 'giphy'),

-- Stretches/Flexibility
('Cat-Cow Stretch', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcXBtNjBxcGxycWNwNHJ0OXNjOXl0MTd4NmxxZTg2YWRqZmxtbWN2ayZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwF34cGDoFFhRfy/giphy.gif', 'giphy'),
('Child''s Pose', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYTRxbHZwMHp3bDVxeXdhaTQ4ZnNkeHA4OWxlaGM2M3FqNmVqc3hnMCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwMHZ4rusG6dcti/giphy.gif', 'giphy'),
('Downward Dog', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdmRrb3V2cHluNWluN3RxZWF5NWZ3YXBrYTl5ZDl1Y3ZwNGRxOXB4MCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwMHZ4rusG6dcti/giphy.gif', 'giphy'),
('Hip Circles', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExd3d2cWI2ajB0OWJrbWl4dGRrbWtyZGo4YTRhOWN0OWpmYXd4dXBzeSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3vRaWAPakjiEVrLG/giphy.gif', 'giphy'),
('Toe Touches', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMWo2cnJpMnVqM29xM2F4YjdjY3M0ZHh4NWc1OHBya2M5NmdhM3kwNyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT8qBff8cRRFf7k2u4/giphy.gif', 'giphy'),
('Standing Quad Stretch', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExOTFtc3Z5OWFqbWJnNm5rYzQ1Y2pyNmI4dTJhcnQ1MzJ5dTFlZG14ZCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwMHZ4rusG6dcti/giphy.gif', 'giphy'),
('Hamstring Stretch', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNHJlMW9ubHF3Y2ViaHh5ZmNjMjNoamozeTVveWxwZmR4N3d5dml1biZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwMHZ4rusG6dcti/giphy.gif', 'giphy'),
('Neck Rolls', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExd3lsemI2OHQ1bTI4OXVkNWRiMG9icnBjeDVhOTBvenFpeHV2YjdueCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3vRaWAPakjiEVrLG/giphy.gif', 'giphy'),
('Shoulder Stretch', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMWVkbHVmdGljemJlY29lMGN3ampmMWVudHRlaTF5YWppc3prMnZ2eCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3vRaWAPakjiEVrLG/giphy.gif', 'giphy'),

-- Yoga/Pilates
('Superman', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExeGNlY3hxejZ5YjU0ZWY2aHR5bG9penl0Ym1odmpqZWhzeGNkM2l1diZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o7bu3hxaeqgi9SJQk/giphy.gif', 'giphy'),
('Bird Dog', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNWs0Y3RjbWpyZWlhYTNmN3VrYnlxYnQ2ZjZuaWtuOXZrdzJ0dnN6ZSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlvU6gXTC7bxKkU/giphy.gif', 'giphy'),
('Cobra Stretch', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExc2E2ZXhkdDZyY3hoaWE4cnV1dXdrZ2U1OXl2bm9ybmZlZ3ExZ3ZtYSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwMHZ4rusG6dcti/giphy.gif', 'giphy'),
('Bridge Pose', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaHZ3N2NpNWN5Y2FtaGdyNzJwbThveWF0YWJhZHQ3NHE5dGFtNXppdSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlPystfePnAI3G8/giphy.gif', 'giphy')
ON CONFLICT (exercise_name) DO NOTHING;