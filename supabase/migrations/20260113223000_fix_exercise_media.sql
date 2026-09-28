-- Fix duplicate/incorrect GIF URLs in exercise_media
UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdmRrb3V2cHluNWluN3RxZWF5NWZ3YXBrYTl5ZDl1Y3ZwNGRxOXB4MCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3q2SaisWTeZnV9wk/giphy.gif' 
WHERE exercise_name IN ('High Knees', 'Jump Squats', 'Box Jumps');

UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdmRrb3V2cHluNWluN3RxZWF5NWZ3YXBrYTl5ZDl1Y3ZwNGRxOXB4MCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohhwMHZ4rusG6dcti/giphy.gif' 
WHERE exercise_name IN ('Downward Dog', 'Child''s Pose', 'Cobra Stretch', 'Standing Quad Stretch', 'Hamstring Stretch');

-- Provide unique URLs for those that were duplicates
UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNTRzZTIybmJlOWRrcmYzbHMwNXBqZXRxdTJnazBhNW1qNnRjMnpsOCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT8qBff8cRRFf7k2u4/giphy.gif' 
WHERE exercise_name = 'Plank';

UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExZ3FhNWZ5bzJ2OHFnMm1sbHlrMWl2MXVmZWx0bGkyZXFmYXo0NWZ0ZCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/26FxsQwgJyU4me9ig/giphy.gif' 
WHERE exercise_name = 'Wall Sit';

UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcnRtY3pqZ2R0bWN0aWN1ZHZpNnBiNnA4ZXJ6bHNjcXZtdXN6cWV4aCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlNQ03J5JxX6lva/giphy.gif' 
WHERE exercise_name = 'Tricep Dips';

UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExanN1ZnE3dWUycGgwYXpiajB1eWg4dG1yZ3l3Z2x3bWR4NnQ0OGxlNSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oKIPavRPgJYaNI97W/giphy.gif' 
WHERE exercise_name IN ('Calf Raises', 'Donkey Kicks', 'Butt Kicks');

UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExM3RtNWtiNDh5cjB3NHl5Z3VtZHB0Z2xsMmRhdWR0NnJ0N3g5d2l1ZiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3vRaWAPakjiEVrLG/giphy.gif' 
WHERE exercise_name IN ('Arm Circles', 'Hip Circles', 'Shoulder Stretch', 'Neck Rolls');

-- Skaters needs its own
UPDATE public.exercise_media 
SET gif_url = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExM21zMDFxMDQwNnVpODI3bjkyZzEzc3VucTB0aXFjNW05bXZra2xtZSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlPystfePnAI3G8/giphy.gif' 
WHERE exercise_name = 'Skaters';
