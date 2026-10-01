-- Tutorial videos for exercises that had none, plus new exercises (glute, Pilates, low-impact,
-- beginner-friendly upper body and mobility) to fill the gaps in the library.
-- Videos were found by searching YouTube and keeping the first embeddable result whose title
-- names the exercise, ranked by relevance, length and channel. To swap one:
--   update public.exercise_media set youtube_video_id='<id>', thumbnail_url='https://i.ytimg.com/vi/<id>/hqdefault.jpg' where exercise_name='<name>';

-- 1. existing exercises that had no video
-- CrossFit: The Overhead Squat
update public.exercise_media set youtube_video_id = 'pn8mqlG0nkE', thumbnail_url = 'https://i.ytimg.com/vi/pn8mqlG0nkE/hqdefault.jpg' where exercise_name = 'Overhead Squat' and youtube_video_id is null;
-- ScottHermanFitness: How To: Barbell Bent-Over Row
update public.exercise_media set youtube_video_id = '9efgcAjQe7E', thumbnail_url = 'https://i.ytimg.com/vi/9efgcAjQe7E/hqdefault.jpg' where exercise_name = 'Barbell Row' and youtube_video_id is null;
-- Bodybuilding.com: Dumbbell Front Squat | Exercise Guide
update public.exercise_media set youtube_video_id = 'MJao9o7ROs0', thumbnail_url = 'https://i.ytimg.com/vi/MJao9o7ROs0/hqdefault.jpg' where exercise_name = 'Front Squat' and youtube_video_id is null;
-- ScottHermanFitness: How To: Standing Straight-Bar Military / Overhead Press
update public.exercise_media set youtube_video_id = '2yjwXTZQDDI', thumbnail_url = 'https://i.ytimg.com/vi/2yjwXTZQDDI/hqdefault.jpg' where exercise_name = 'Barbell Overhead Press' and youtube_video_id is null;
-- Girls Gone Strong | Women's Health & Fitness: How To Do a Barbell Hip Thrust
update public.exercise_media set youtube_video_id = 'Zp26q4BY5HE', thumbnail_url = 'https://i.ytimg.com/vi/Zp26q4BY5HE/hqdefault.jpg' where exercise_name = 'Hip Thrust Barbell' and youtube_video_id is null;
-- The Kneesovertoesguy: How to Do a Nordic Hamstring Curl
update public.exercise_media set youtube_video_id = '6NCN6kOagfY', thumbnail_url = 'https://i.ytimg.com/vi/6NCN6kOagfY/hqdefault.jpg' where exercise_name = 'Nordic Hamstring Curl' and youtube_video_id is null;
-- PureGym: How to Do A Conventional Deadlift Correctly
update public.exercise_media set youtube_video_id = 'GxsLrTzyGUU', thumbnail_url = 'https://i.ytimg.com/vi/GxsLrTzyGUU/hqdefault.jpg' where exercise_name = 'Conventional Deadlift' and youtube_video_id is null;
-- Buff Dudes: How to Perform Bench Press - Tutorial & Proper Form
update public.exercise_media set youtube_video_id = 'gRVjAtPip0Y', thumbnail_url = 'https://i.ytimg.com/vi/gRVjAtPip0Y/hqdefault.jpg' where exercise_name = 'Bench Press' and youtube_video_id is null;
-- Max Euceda: How to do the INCLINE DUMBBELL BENCH PRESS! | 2 Minute Tutorial
update public.exercise_media set youtube_video_id = 'IP4oeKh1Sd4', thumbnail_url = 'https://i.ytimg.com/vi/IP4oeKh1Sd4/hqdefault.jpg' where exercise_name = 'Incline Bench Press' and youtube_video_id is null;
-- FitnessFAQs: How To Glute Ham Raise Eccentric
update public.exercise_media set youtube_video_id = 'owGSST60JWE', thumbnail_url = 'https://i.ytimg.com/vi/owGSST60JWE/hqdefault.jpg' where exercise_name = 'Glute Ham Raise' and youtube_video_id is null;
-- Nuffield Health: Romanian Deadlift | Nuffield Health
update public.exercise_media set youtube_video_id = '7j-2w4-P14I', thumbnail_url = 'https://i.ytimg.com/vi/7j-2w4-P14I/hqdefault.jpg' where exercise_name = 'Romanian Deadlift' and youtube_video_id is null;
-- Buff Dudes: How to Perform the Squat - Proper Squats Form & Technique
update public.exercise_media set youtube_video_id = 'Dy28eq2PjcM', thumbnail_url = 'https://i.ytimg.com/vi/Dy28eq2PjcM/hqdefault.jpg' where exercise_name = 'Barbell Squat' and youtube_video_id is null;
-- SaturnoMovement: What You Need to Do to Unlock the Strict Ring Muscle Up
update public.exercise_media set youtube_video_id = '_-5444uIV6M', thumbnail_url = 'https://i.ytimg.com/vi/_-5444uIV6M/hqdefault.jpg' where exercise_name = 'Ring Muscle Up' and youtube_video_id is null;
-- Rubberbanditz: How to Do Front Lever Rows
update public.exercise_media set youtube_video_id = 'vui6NkGu8pU', thumbnail_url = 'https://i.ytimg.com/vi/vui6NkGu8pU/hqdefault.jpg' where exercise_name = 'Front Lever Row' and youtube_video_id is null;
-- Yahya AK: Hanging Oblique Knee Raise - Abs Exercise
update public.exercise_media set youtube_video_id = 'L1rt7qr5LCk', thumbnail_url = 'https://i.ytimg.com/vi/L1rt7qr5LCk/hqdefault.jpg' where exercise_name = 'Hanging Oblique Raise' and youtube_video_id is null;
-- Howcast: How to Do a Russian Twist | Ab Workout
update public.exercise_media set youtube_video_id = 'wkD8rjkodUI', thumbnail_url = 'https://i.ytimg.com/vi/wkD8rjkodUI/hqdefault.jpg' where exercise_name = 'Weighted Russian Twist' and youtube_video_id is null;
-- Pierre's Elite Performance: TOP 5 SPRINT MECHANIC DRILLS | SPEED TRAINING FOR ATHLETES
update public.exercise_media set youtube_video_id = '3Du0OiBJz0Y', thumbnail_url = 'https://i.ytimg.com/vi/3Du0OiBJz0Y/hqdefault.jpg' where exercise_name = 'Sprint Interval' and youtube_video_id is null;
-- CrossFit: The Ring Row
update public.exercise_media set youtube_video_id = 'sEAOZc77wk8', thumbnail_url = 'https://i.ytimg.com/vi/sEAOZc77wk8/hqdefault.jpg' where exercise_name = 'Ring Row' and youtube_video_id is null;
-- BuiltLean®: How To Do Burpees With Proper Form
update public.exercise_media set youtube_video_id = 'G2hv_NYhM-A', thumbnail_url = 'https://i.ytimg.com/vi/G2hv_NYhM-A/hqdefault.jpg' where exercise_name = 'Plyometric Burpee' and youtube_video_id is null;
-- Daniel Hristov: FROM TUCK PLANCHE TO STRADDLE PLANCHE with Daniel Hristov
update public.exercise_media set youtube_video_id = '9Cy1fuEht14', thumbnail_url = 'https://i.ytimg.com/vi/9Cy1fuEht14/hqdefault.jpg' where exercise_name = 'Straddle Planche' and youtube_video_id is null;
-- Bootcamp Co.: 20 Agility Ladder Drills - Bootcamp ideas for personal Trainers
update public.exercise_media set youtube_video_id = '66oUAhI0nQQ', thumbnail_url = 'https://i.ytimg.com/vi/66oUAhI0nQQ/hqdefault.jpg' where exercise_name = 'Agility Run' and youtube_video_id is null;
-- ScottHermanFitness: How To: Dumbbell Stepping Lunge
update public.exercise_media set youtube_video_id = 'D7KaRcUTQeE', thumbnail_url = 'https://i.ytimg.com/vi/D7KaRcUTQeE/hqdefault.jpg' where exercise_name = 'Weighted Lunge' and youtube_video_id is null;
-- Trackwired: BOUNDING: Bounding Routine Alternate Leg Bounds
update public.exercise_media set youtube_video_id = 'b3124L0KK3Q', thumbnail_url = 'https://i.ytimg.com/vi/b3124L0KK3Q/hqdefault.jpg' where exercise_name = 'Bounding' and youtube_video_id is null;
-- ScottHermanFitness: How To: Dumbbell Bent-Over Row (Single-Arm)
update public.exercise_media set youtube_video_id = 'pYcpY20QaE8', thumbnail_url = 'https://i.ytimg.com/vi/pYcpY20QaE8/hqdefault.jpg' where exercise_name = 'Single Arm Row' and youtube_video_id is null;
-- ScottHermanFitness: How To: Box Jump
update public.exercise_media set youtube_video_id = 'hxldG9FX4j4', thumbnail_url = 'https://i.ytimg.com/vi/hxldG9FX4j4/hqdefault.jpg' where exercise_name = 'Box Jump High' and youtube_video_id is null;
-- Support Team: How to: The CrossFit Dumbbell Power Snatch
update public.exercise_media set youtube_video_id = 'HHsOcHb_IFI', thumbnail_url = 'https://i.ytimg.com/vi/HHsOcHb_IFI/hqdefault.jpg' where exercise_name = 'Snatch' and youtube_video_id is null;

-- 2. new exercises
-- Nuffield Health: How To Burpee | Nuffield Health
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Burpee', 'intermediate', 'NCqbpkoiyXE', 'https://i.ytimg.com/vi/NCqbpkoiyXE/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Well+Good: How to do a Single-Leg Glute Bridge | The Right Way | Well+Good
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Single Leg Glute Bridge', 'beginner', '_K_di6h2-Wg', 'https://i.ytimg.com/vi/_K_di6h2-Wg/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Foundation Chiropractic + Physiotherapy: Banded Lateral Walks *How to active your GLUTES*
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Banded Lateral Walk', 'beginner', '5VtGyiddPh4', 'https://i.ytimg.com/vi/5VtGyiddPh4/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Joanna Soh: How to do Squat Pulse | Joanna Soh
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Squat Pulse', 'beginner', 'N4fzbBv4BFI', 'https://i.ytimg.com/vi/N4fzbBv4BFI/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Mike | J2FIT Strength & Conditioning: Dumbbell Hip Thrust (FULL TUTORIAL) - Glute Exercises for Beginners
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Dumbbell Hip Thrust', 'intermediate', '29OfN4ztW_g', 'https://i.ytimg.com/vi/29OfN4ztW_g/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- KOH Physical Therapy Lab®: Monster Walks - Strengthening the gluteus medius
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Monster Walk', 'intermediate', 'O_GEUdxQETA', 'https://i.ytimg.com/vi/O_GEUdxQETA/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Pilates Anytime: Pilates Exercise: The Hundred | Pilates Anytime
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Pilates Hundred', 'beginner', '9mlone4NObI', 'https://i.ytimg.com/vi/9mlone4NObI/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Pilates Anytime: Pilates Exercise: The Roll Up | Pilates Anytime
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Pilates Roll Up', 'intermediate', 'H_-JE2yN1W0', 'https://i.ytimg.com/vi/H_-JE2yN1W0/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Pilates Anytime: Pilates Exercise: Swimming | Pilates Anytime
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Pilates Swimming', 'beginner', 'rbcvbbtB6E0', 'https://i.ytimg.com/vi/rbcvbbtB6E0/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Stylecraze Fitness: Scissor Kicks For Women Abs | How To
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Scissor Kick', 'beginner', 'lQt99ISuMA8', 'https://i.ytimg.com/vi/lQt99ISuMA8/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- The Pelvic Studio: Table Top + Toe Taps Demo
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Toe Taps', 'beginner', 'ZG_f0hPEBKc', 'https://i.ytimg.com/vi/ZG_f0hPEBKc/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- LivestrongWoman: Reverse Crunch
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Reverse Crunch', 'beginner', 'gAyTBB4lm3I', 'https://i.ytimg.com/vi/gAyTBB4lm3I/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Leap Fitness: How to Do：SIDE-LYING LEG LIFT
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Side Lying Leg Lift', 'beginner', 'VlwBJE1WtOQ', 'https://i.ytimg.com/vi/VlwBJE1WtOQ/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Leap Fitness: How to Do：SIDE STEP JACKS
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Step Jack', 'beginner', 'p75NmUtH9so', 'https://i.ytimg.com/vi/p75NmUtH9so/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- LIVESTRONG: How to Do Pelvic Tilt Exercises
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Pelvic Tilt', 'beginner', 'lTX15Qk1xTM', 'https://i.ytimg.com/vi/lTX15Qk1xTM/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- ScottHermanFitness: How To: Tricep Kickback (Dumbbell)
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Tricep Kickback', 'beginner', '6SS6K3lAwZ8', 'https://i.ytimg.com/vi/6SS6K3lAwZ8/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Rehab My Patient: How to march on the spot
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Marching In Place', 'beginner', '9wl_AiNhYP0', 'https://i.ytimg.com/vi/9wl_AiNhYP0/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Vive Health: How to Perform Wall Angel for Tight Upper Back
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Wall Angel', 'beginner', '1UU4VvklQ44', 'https://i.ytimg.com/vi/1UU4VvklQ44/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Yoga & You: How to do Ananda Balasana - Happy Baby Pose
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Happy Baby Pose', 'beginner', 'Ppku7i3ypGM', 'https://i.ytimg.com/vi/Ppku7i3ypGM/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Pilates Anytime: Pilates Exercise: Single Leg Stretch | Pilates Anytime
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Single Leg Stretch', 'beginner', 'Ad4lgW4ieAM', 'https://i.ytimg.com/vi/Ad4lgW4ieAM/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- Di Hickman: How to improve your butterfly stretch - What NOT to do in Baddha Konasana
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Butterfly Stretch', 'beginner', 'R04b_pZEwEE', 'https://i.ytimg.com/vi/R04b_pZEwEE/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
-- LIVESTRONG: How to Do Incline Push Ups
insert into public.exercise_media (exercise_name, fitness_level, youtube_video_id, thumbnail_url) values ('Incline Push Up', 'beginner', 'Z0bRiVhnO8Q', 'https://i.ytimg.com/vi/Z0bRiVhnO8Q/hqdefault.jpg') on conflict (exercise_name) do update set youtube_video_id = coalesce(public.exercise_media.youtube_video_id, excluded.youtube_video_id), thumbnail_url = coalesce(public.exercise_media.thumbnail_url, excluded.thumbnail_url);
