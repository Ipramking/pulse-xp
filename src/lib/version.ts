// ─── App version ─────────────────────────────────────────────────────────────
// Bump APP_VERSION and update WHATS_NEW before every deploy.
// The update banner shown to all users (web + PWA) reads from here.

export const APP_VERSION = "1.8.0";

// Builds older than this are told the update is REQUIRED (non-dismissible).
// Raise it only when an old build genuinely can't work any more (e.g. the server
// dropped an API it relied on); otherwise leave it so updates stay optional.
export const MIN_SUPPORTED_VERSION = "1.8.0";

// Where the deployed site advertises its latest release (see scripts/gen-version.mjs)
export const VERSION_URL = "https://pulse-xp.vercel.app/version.json";

export const WHATS_NEW = [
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

export const RELEASE_DATE = "September 2026";
