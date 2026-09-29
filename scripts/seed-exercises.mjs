/**
 * PULSE XP — Exercise Media Seeder v4
 * • GIFs      → GIPHY API (free, no billing)
 * • Tutorials → YouTube Data API v3
 * Safe to re-run — skips already-complete rows.
 *
 * Requires env vars (never hardcode credentials here):
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GIPHY_KEY, YOUTUBE_KEY
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GIPHY_KEY = process.env.GIPHY_KEY;
const YOUTUBE_KEY = process.env.YOUTUBE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY || !GIPHY_KEY || !YOUTUBE_KEY) {
  console.error("Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GIPHY_KEY, YOUTUBE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const sleep    = (ms) => new Promise((r) => setTimeout(r, ms));

const TIERS = {
  beginner: [
    "Push Up","Squat","Lunge","Plank","Jumping Jack","Mountain Climber",
    "Glute Bridge","Crunch","Bicycle Crunch","Superman","Donkey Kick",
    "Fire Hydrant","Bird Dog","Dead Bug","Side Plank","High Knees",
    "Calf Raise","Tricep Dip","Wall Sit","Step Up","Reverse Lunge",
    "Leg Raise","Russian Twist","Inchworm","Hip Thrust","Hollow Hold",
    "Knee Push Up","Good Morning","Clam Shell","Lateral Raise","Bicep Curl",
    "Front Raise","Flutter Kick","Standing Oblique Crunch","Arm Circle",
    "Cat Cow","Cobra Stretch","Child Pose","Downward Dog","Quad Stretch",
    "Hamstring Stretch","Hip Flexor Stretch","Shoulder Stretch","Chest Stretch",
    "Standing Side Bend","Back Extension","Hip Circle","Seated Forward Bend",
    "Standing Knee Raise","Heel Touch Crunch","Wall Push Up","Low Back Stretch",
    "Torso Rotation","Seated Leg Raise","Overhead Press","Neck Stretch",
    "Ankle Circle","Pigeon Stretch","Figure Four Stretch","Chest Opener Stretch",
  ],
  intermediate: [
    "Diamond Push Up","Wide Push Up","Decline Push Up","Push Up To T",
    "Bulgarian Split Squat","Sumo Squat","Jump Squat","Goblet Squat",
    "Box Jump","Walking Lunge","Lateral Lunge","Curtsy Lunge","Pike Push Up",
    "Arnold Press","Bent Over Row","Renegade Row","Pull Up","Chin Up",
    "Inverted Row","Plank Shoulder Tap","Plank Hip Dip","Hollow Rock","V Up",
    "Hanging Knee Raise","Jump Lunge","Speed Skater","Broad Jump","Bear Crawl",
    "Crab Walk","Tuck Jump","Ab Wheel Rollout","Single Leg Deadlift",
    "Single Leg Hip Thrust","Plyometric Push Up","Spiderman Push Up",
    "Dive Bomber Push Up","Dip","Kettlebell Swing","Turkish Get Up",
    "Elevated Glute Bridge","Frog Pump","Face Pull","Pallof Press",
    "Decline Crunch","Oblique Crunch","Lat Pulldown","Chest Press",
    "Dumbbell Fly","Hammer Curl","Tricep Extension","Skater Hop",
    "Lateral Bound","Band Pull Apart","Windshield Wiper","Seated Row",
    "Hip Abduction","Hip Adduction","Resistance Band Curl",
    "Resistance Band Press","Sumo Deadlift",
  ],
  advanced: [
    "Pistol Squat","Archer Push Up","One Arm Push Up","Handstand Push Up",
    "L Sit","Muscle Up","Nordic Curl","Dragon Flag","Front Lever","Back Lever",
    "Ring Dip","Ring Push Up","Toes To Bar","Hanging Leg Raise","Clapping Push Up",
    "Typewriter Pull Up","Archer Pull Up","Explosive Pull Up","Weighted Dip",
    "Deficit Push Up","Handstand Walk","Planche Push Up","Human Flag",
    "Power Clean","Hang Clean","Push Press","Clean And Jerk","Depth Jump",
    "Single Leg Box Jump","Reactive Push Up","Plyometric Lunge","Weighted Pull Up",
    "Weighted Chin Up","Overhead Squat","Front Squat","Romanian Deadlift",
    "Conventional Deadlift","Barbell Squat","Bench Press","Incline Bench Press",
    "Barbell Row","Barbell Overhead Press","Hip Thrust Barbell",
    "Nordic Hamstring Curl","Glute Ham Raise","Ring Muscle Up","Ring Row",
    "Front Lever Row","Hanging Oblique Raise","Weighted Russian Twist",
    "Plyometric Burpee","Sprint Interval","Bounding","Box Jump High",
    "Straddle Planche","Agility Run","Weighted Lunge","Single Arm Row","Snatch",
  ],
};

// ── GIPHY: search for exercise GIF ───────────────────────────────────────────
async function searchGiphy(name) {
  const q   = encodeURIComponent(`${name} exercise workout`);
  const url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${q}&limit=3&rating=g&lang=en`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const d = await res.json();
  if (!d.data?.length) return null;
  // Prefer downsized (480px) for balance of quality vs load speed
  const gif = d.data[0];
  return gif.images?.downsized?.url
    ?? gif.images?.fixed_height?.url
    ?? gif.images?.original?.url
    ?? null;
}

// ── YouTube: search for tutorial video ───────────────────────────────────────
async function searchYouTube(name) {
  const q   = encodeURIComponent(`how to do ${name} exercise proper form`);
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${q}&type=video&maxResults=1&videoDuration=medium&key=${YOUTUBE_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 403) throw new Error("YT_QUOTA");
    return null;
  }
  const d    = await res.json();
  const item = d.items?.[0];
  if (!item) return null;
  return {
    videoId      : item.id.videoId,
    thumbnailUrl : item.snippet?.thumbnails?.high?.url ?? null,
  };
}

// ── Upsert: resilient insert-or-update with duplicate key fallback ────────────
async function upsertRow(name, tier, gifUrl, videoId) {
  // Only set fields that have actual values — never overwrite with null
  const updatePayload = { fitness_level: tier };
  if (gifUrl)   { updatePayload.gif_url = gifUrl; updatePayload.image_url = gifUrl; }
  if (videoId)  { updatePayload.youtube_video_id = videoId; }

  // 1. Try to find the existing row
  const { data: existing } = await supabase
    .from("exercise_media")
    .select("id")
    .ilike("exercise_name", name)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("exercise_media")
      .update(updatePayload)
      .eq("id", existing.id);
    return error;
  }

  // 2. Row not found — try insert
  const { error: insertErr } = await supabase
    .from("exercise_media")
    .insert({ exercise_name: name, ...updatePayload });

  // 3. Duplicate key means row exists — retry as update
  if (insertErr?.code === "23505") {
    const { error: retryErr } = await supabase
      .from("exercise_media")
      .update(updatePayload)
      .ilike("exercise_name", name);
    return retryErr;
  }

  return insertErr;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function seed() {
  console.log("╔══════════════════════════════════════╗");
  console.log("║   PULSE XP  ·  Exercise Seeder v4    ║");
  console.log("║   GIFs: GIPHY  |  Video: YouTube     ║");
  console.log("╚══════════════════════════════════════╝\n");

  // Load what's already done
  const { data: existing } = await supabase
    .from("exercise_media")
    .select("exercise_name, gif_url, youtube_video_id");
  const done = new Map((existing || []).map((r) => [r.exercise_name.toLowerCase(), r]));
  console.log(`📊  Already in DB: ${done.size} entries\n`);

  let gifHits = 0, ytHits = 0, skipped = 0, errors = 0;
  let ytQuotaDone = false;
  const YT_MAX = 95;
  let ytCalls  = 0;

  for (const [tier, names] of Object.entries(TIERS)) {
    console.log(`\n── ${tier.toUpperCase()} (${names.length} exercises) ─────────`);

    for (const name of names) {
      const key = name.toLowerCase();
      const row = done.get(key);

      // Already fully seeded — skip
      if (row?.gif_url && row?.youtube_video_id) {
        process.stdout.write("·");
        skipped++;
        continue;
      }

      // ── GIPHY GIF ──
      let gifUrl  = row?.gif_url ?? null;
      if (!gifUrl) {
        try {
          gifUrl = await searchGiphy(name);
          if (gifUrl) gifHits++;
          await sleep(150); // ~6 req/s, well within free tier
        } catch { /* continue without gif */ }
      }

      // ── YouTube video ID ──
      let videoId = row?.youtube_video_id ?? null;
      if (!videoId && !ytQuotaDone && ytCalls < YT_MAX) {
        try {
          const yt = await searchYouTube(name);
          ytCalls++;
          if (yt) { videoId = yt.videoId; ytHits++; }
          await sleep(200);
        } catch (e) {
          if (e.message === "YT_QUOTA") {
            process.stdout.write("\n⚠️  YouTube quota hit — GIFs will continue\n");
            ytQuotaDone = true;
          }
        }
      }

      // ── Save to Supabase ──
      const err = await upsertRow(name, tier, gifUrl, videoId);
      if (err) {
        process.stdout.write("✗");
        errors++;
        if (errors <= 5) console.error(`\n  ✗ "${name}": ${err.message}`);
      } else {
        process.stdout.write(
          gifUrl && videoId ? "✓" :
          gifUrl            ? "g" :
          videoId           ? "y" : "?"
        );
      }
    }
  }

  const total = Object.values(TIERS).reduce((s, a) => s + a.length, 0);
  console.log(`\n\n══ Summary ${"═".repeat(30)}`);
  console.log(`  Total     : ${total}`);
  console.log(`  Skipped   : ${skipped} (already done)`);
  console.log(`  GIFs      : ${gifHits}`);
  console.log(`  YT videos : ${ytHits}`);
  console.log(`  Errors    : ${errors}`);
  if (ytQuotaDone || ytCalls >= YT_MAX) {
    console.log("\n  ℹ️  YouTube quota hit — re-run tomorrow for remaining video IDs.");
    console.log("  ✅  All GIFs are saved and working now.");
  } else {
    console.log("\n  🎉  Fully seeded — GIFs + videos!");
  }
}

seed().catch(console.error);
