import { normalizeExercise, formatReps } from "../src/lib/exerciseFormat.ts";
import { classifyExercise, computeHunterStats } from "../src/lib/hunterStats.ts";
import { buildPerformanceContext, summarisePerformance } from "../supabase/functions/_shared/performance.ts";
import { compareVersions } from "../src/lib/semver.ts";
import { bestMatch, nameTokens } from "../src/lib/exerciseMatch.ts";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`);
};

// The reported bug: Child Pose arrives with no reps at all
const child = normalizeExercise({ name: "Child Pose", sets: 1 });
eq("missing reps -> timed hold, never undefined", child.reps, "30s");
eq("missing reps renders as '30s', not 'undefined reps'", formatReps(child.reps), "30s");
eq("hold time under duration_seconds is honoured", normalizeExercise({ name: "Plank", sets: 3, duration_seconds: 45 }).reps, "45s");
eq("null reps handled", normalizeExercise({ name: "X", sets: 2, reps: null }).reps, "30s");
eq("numeric string coerced", normalizeExercise({ name: "Push Up", sets: 3, reps: "12" }).reps, 12);
eq("string sets coerced", normalizeExercise({ name: "Push Up", sets: "3", reps: 12 }).sets, 3);
eq("missing sets defaults to 1", normalizeExercise({ name: "Pose", reps: "20s" }).sets, 1);
eq("12 -> '12 reps'", formatReps(12), "12 reps");
eq("'10 each side' left alone", formatReps("10 each side"), "10 each side");
eq("'12' string -> '12 reps'", formatReps("12"), "12 reps");

// Stat classification
const dom = (n: string) => { const w = classifyExercise(n); return Object.entries(w).sort((a, b) => b[1] - a[1])[0][0]; };
eq("Squat -> str", dom("Squat"), "str");
eq("Push Up -> str", dom("Push Up"), "str");
eq("Jump Squat -> agi (explosive wins over squat)", dom("Jump Squat"), "agi");
eq("Burpee -> agi", dom("Burpee"), "agi");
eq("Mountain Climber -> agi", dom("Mountain Climber"), "agi");
eq("Child Pose -> vit", dom("Child Pose"), "vit");
eq("Downward Dog -> vit", dom("Downward Dog Pose"), "vit");
eq("Plank -> vit-leaning hold", dom("Plank"), "vit");
eq("Jumping Jack -> agi", dom("Jumping Jack"), "agi");
eq("unknown exercise gets a default, not a crash", typeof classifyExercise("Zzyzx Flurb").str, "number");

// Stat computation
const empty = computeHunterStats([]);
eq("no history -> baseline 10/10/10", empty, { str: 10, agi: 10, vit: 10 });
const s = computeHunterStats([{ exercises: [{ name: "Squat", sets: 3, reps: 10 }, { name: "Child Pose", sets: 1 }] }]);
eq("strength work raises STR above baseline", s.str > 10, true);
eq("STR > VIT after a squat-heavy session", s.str > s.vit, true);
eq("malformed exercises don't throw", computeHunterStats([{ exercises: "nope" }, { exercises: [null, {}, { name: "Squat" }] }] as never).str >= 10, true);


// ── Performance context for the AI ───────────────────────────────────────────
eq("no logs -> no prompt block", buildPerformanceContext([]), "");
const L = (d: string, name: string, reps: number, kg: number | null) => ({ exercise_name: name, reps, weight_kg: kg, created_at: `${d}T08:00:00Z` });
const ctxA = buildPerformanceContext([L("2026-09-30", "Squat", 10, 40), L("2026-09-30", "Squat", 8, 42.5), L("2026-09-20", "Squat", 6, 50)]);
eq("heaviest set of the LAST session is used", ctxA.includes("last 42.5 kg x 8"), true);
eq("best-ever heavier than last is mentioned", ctxA.includes("best ever 50 kg x 6"), true);
eq("under 10 reps -> hold load, add reps", ctxA.includes("keep 42.5 kg and aim for 9-10 reps"), true);
const ctxB = buildPerformanceContext([L("2026-09-30", "Bench Press", 12, 30)]);
eq("10+ reps -> add 2.5 kg", ctxB.includes("target 32.5 kg for ~8-10 reps"), true);
const ctxC = buildPerformanceContext([L("2026-09-30", "Push Up", 15, null)]);
eq("bodyweight -> more reps, no invented weight", ctxC.includes("aim for 16-17 reps") && !ctxC.includes("kg"), true);
eq("0-rep (missed) sets are ignored", summarisePerformance([L("2026-09-30", "Squat", 0, 40)]).length, 0);
eq("capped at 12 exercises", summarisePerformance(Array.from({ length: 30 }, (_, i) => L("2026-09-30", `Ex${i}`, 5, 10))).length, 12);

// ── Version comparison (drives the update prompt) ────────────────────────────
eq("1.10.0 is newer than 1.9.0 (numeric, not string)", compareVersions("1.10.0", "1.9.0"), 1);
eq("equal versions", compareVersions("1.8.0", "1.8.0"), 0);
eq("older", compareVersions("1.7.2", "1.8.0"), -1);
eq("missing patch treated as 0", compareVersions("2.0", "2.0.0"), 0);


// ── Matching exercise names to tutorial videos ───────────────────────────────
const LIB = ["Push Up", "Squat", "Lunge", "Plank", "Glute Bridge", "Jumping Jack", "Mountain Climber", "Cat Cow",
  "Child Pose", "Pigeon Stretch", "Plank Shoulder Tap", "Speed Skater", "Burpee", "Wall Push Up", "Diamond Push Up",
  "Bench Press", "Incline Bench Press", "High Knees", "Downward Dog", "Crunch", "Bicycle Crunch", "Side Plank"].map((exercise_name) => ({ exercise_name }));
const m = (n: string) => bestMatch(n, LIB)?.exercise_name ?? null;
eq("plural: Squats -> Squat", m("Squats"), "Squat");
eq("hyphen + plural: Push-ups -> Push Up", m("Push-ups"), "Push Up");
eq("apostrophe + suffix: Child's Pose -> Child Pose", m("Child's Pose"), "Child Pose");
eq("hyphen + suffix: Cat-Cow Stretch -> Cat Cow", m("Cat-Cow Stretch"), "Cat Cow");
eq("pose vs stretch: Pigeon Pose -> Pigeon Stretch", m("Pigeon Pose"), "Pigeon Stretch");
eq("subset: Shoulder Taps -> Plank Shoulder Tap", m("Shoulder Taps"), "Plank Shoulder Tap");
eq("subset: Skaters -> Speed Skater", m("Skaters"), "Speed Skater");
eq("plural: Jumping Jacks -> Jumping Jack", m("Jumping Jacks"), "Jumping Jack");
eq("plural: Mountain Climbers -> Mountain Climber", m("Mountain Climbers"), "Mountain Climber");
eq("plural: Burpees -> Burpee", m("Burpees"), "Burpee");
eq("case/word order: push UP -> Push Up", m("push UP"), "Push Up");
eq("exact beats subset: Plank -> Plank (not Side Plank)", m("Plank"), "Plank");
eq("exact beats subset: Push Up -> Push Up (not Wall/Diamond)", m("Push Up"), "Push Up");
eq("-ches plural: Crunches -> Crunch", m("Crunches"), "Crunch");
eq("a different move is NOT matched: Pull Up", m("Pull Up"), null);
eq("single shared word is not enough: Press -> null", m("Press"), null);
eq("garbage -> null", m("Zzyzx Flurb"), null);
eq("empty -> null", m(""), null);
eq("tokens ignore generic words", nameTokens("Cat-Cow Stretch"), ["cat", "cow"]);

console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} FAILED`);
Deno.exit(failed === 0 ? 0 : 1);
