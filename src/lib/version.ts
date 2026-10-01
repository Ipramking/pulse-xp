// ─── App version ─────────────────────────────────────────────────────────────
// Bump APP_VERSION and update WHATS_NEW before every deploy.
// The update banner shown to all users (web + PWA) reads from here.

export const APP_VERSION = "1.9.1";

// Builds older than this are told the update is REQUIRED (non-dismissible).
// Raise it only when an old build genuinely can't work any more (e.g. the server
// dropped an API it relied on); otherwise leave it so updates stay optional.
export const MIN_SUPPORTED_VERSION = "1.9.0";

// Where the deployed site advertises its latest release (see scripts/gen-version.mjs)
export const VERSION_URL = "https://pulse-xp.vercel.app/version.json";

export const WHATS_NEW = [
  "Gates now have their own page: your progress, the top 3, who has finished and who's still going",
  "Update bonus: a 1,000 XP reserve - the first players to update and join the Gate earn 50 XP each",
  "New sign-up, email confirmation and password reset screens, with clear steps and resend",
  "Workout generation fixed and more reliable, with automatic fallback if one AI model is down",
  "Tutorial videos now match every exercise name, with many more videos added",
  "More exercises: glute, Pilates and low-impact moves, plus Burpees",
  "Streak freezes: earn one every 7 days - it saves your streak if you miss a single day",
  "Weekly System Report every Monday: XP, rank movement and your next target",
  "Rivals & Shadows: race last week's you, or a friend of your choice",
  "Log your real weights and reps - workouts now build on what you actually lifted",
  "Seasons: monthly rankings with Open and Rookie divisions, XP rewards and badges",
  "Download or permanently delete your data any time in Settings; Privacy Policy and Terms added",
  "The app now tells you when a new version is out, and what changed",
  "More private and secure: profile details, food photos and shared links are locked down",
  "XP, streaks and Gate progress are now verified by the server - fairer leaderboards for everyone",
  "Workouts need to be done for real to count: finishing impossibly fast no longer earns XP",
  "Added STR / AGI / VIT attributes on your Progress page, built from your training",
  "Gate invites now notify your friends",
  "Public Gates are listed again, showing 'Your gate' / 'Joined' instead of a Join button",
  "Fixed 'undefined reps' on timed holds and yoga poses",
  "Fixed meals/workouts landing on the wrong day for some timezones",
  "Security: ranks and XP can no longer be edited directly",
  "Built to handle many more users: AI usage is now pooled and capped gracefully",
  "Fixed 'Failed to enable notifications' - now works properly",
  "Fixed shared workout/gate links pointing to a broken localhost address",
  "Fixed Gates you could join over and over - now shows Ended/already-in state",
  "Added a player class (Berserker, Monk, Mystic...) shown on the leaderboard",
  "Added Yoga as an onboarding goal",
  "Friends now show completed-Gates count",
  "Voice coaching now actually works on Android (real native text-to-speech)",
  "Notification settings show your real permission status, with a direct link to fix it if blocked",
  "Redesigned onboarding: pick a starting rank (F-S), multiple goals, and your real equipment",
  "New SS/SSS elite ranks, and an admin panel for managing them",
  "Daily challenges are now based on real activity, not a tap-to-complete checkbox",
  "Diet tab: browse past days, see history totals, and edit logged meals",
];

export const RELEASE_DATE = "October 2026";
