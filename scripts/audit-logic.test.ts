import { normalizeExercise, formatReps } from "../src/lib/exerciseFormat.ts";
import { classifyExercise, computeHunterStats } from "../src/lib/hunterStats.ts";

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

console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} FAILED`);
Deno.exit(failed === 0 ? 0 : 1);
