// ─── App version ─────────────────────────────────────────────────────────────
// Bump APP_VERSION and update WHATS_NEW before every deploy.
// The update banner shown to all users (web + PWA) reads from here.

export const APP_VERSION = "1.7.1";

export const WHATS_NEW = [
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
