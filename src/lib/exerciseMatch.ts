// Matches an exercise name from ANY source (the AI, the offline fallback, a custom
// workout) to a row of the tutorial-video library, tolerating the ways the same move
// gets written: "Squats" / "Squat", "Push-ups" / "Push Up", "Child's Pose" / "Child Pose",
// "Cat-Cow Stretch" / "Cat Cow". Pure and dependency-free so it can be unit tested.

// Words that don't identify a movement. "Pigeon Pose" and "Pigeon Stretch" are the same move.
const GENERIC = new Set(["stretch", "pose", "exercise", "the", "a", "with", "hold", "variation"]);

// Words that describe a KIND of movement, not which one: sharing only "press" or "curl"
// says nothing ("Overhead Press" is not "Bench Press"), so they never match alone.
const WEAK = new Set(["press", "curl", "row", "raise", "fly", "lift", "extension", "kick", "walk", "thrust", "twist",
  "jump", "step", "hop", "circle", "rotation", "swing", "pull", "push", "deadlift", "squat", "lunge", "plank", "crunch"]);

function stem(w: string): string {
  if (w.length <= 2) return w;
  // "ups" -> "up", "abs" -> "ab"; but keep "gas", "bus", "cross"
  if (w.length === 3) return w.endsWith("s") && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (/(ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/['’`]/g, "") // child's -> childs
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w.length > 0)
    .map(stem)
    .filter((w) => w.length > 1 && !GENERIC.has(w));
}

const key = (tokens: string[]) => [...tokens].sort().join(" ");

/**
 * Best library row for `name`, or null. Preference order:
 *   1. same words after normalising (any order, plural/hyphen/apostrophe-insensitive)
 *   2. one name's words contained in the other's ("Shoulder Taps" -> "Plank Shoulder Tap"),
 *      taking the closest in length
 * Never guesses on a single shared generic word.
 */
export function bestMatch<T extends { exercise_name: string }>(name: string, rows: T[]): T | null {
  const q = nameTokens(name);
  if (q.length === 0) return null;
  const qKey = key(q);
  const qSet = new Set(q);

  let exact: T | null = null;
  let best: { row: T; score: number } | null = null;

  for (const row of rows) {
    const t = nameTokens(row.exercise_name);
    if (t.length === 0) continue;
    if (key(t) === qKey) {
      exact = row;
      break;
    }
    const tSet = new Set(t);
    const shared = q.filter((w) => tSet.has(w)).length;
    const queryInside = shared === qSet.size; // every word we were asked for appears in the row
    const rowInside = shared === tSet.size; // every word in the row appears in the query
    if (!queryInside && !rowInside) continue;
    // Sharing a single generic word ("press", "curl", "row"...) is not a match
    if (shared === 1 && q.filter((w) => tSet.has(w)).every((w) => WEAK.has(w))) continue;
    // ...and one shared word is too weak when the other side is long
    if (shared < 2 && Math.max(qSet.size, tSet.size) > 2) continue;
    const score = shared / Math.max(qSet.size, tSet.size);
    if (!best || score > best.score) best = { row, score };
  }

  return exact ?? best?.row ?? null;
}
