-- Part of dropping GIFs in favor of pure YouTube tutorials: a persisted
-- thumbnail so exercise pickers still show a preview image without needing
-- the GIF pipeline. Backfilled deterministically from YouTube's own
-- thumbnail URL pattern (no API quota cost) for every row that already has
-- a video; the seed script will populate it for new rows going forward.
ALTER TABLE public.exercise_media ADD COLUMN thumbnail_url TEXT;

UPDATE public.exercise_media
SET thumbnail_url = 'https://img.youtube.com/vi/' || youtube_video_id || '/hqdefault.jpg'
WHERE youtube_video_id IS NOT NULL;
