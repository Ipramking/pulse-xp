// Turns a user's recent self-logged sets into a prompt block so the AI can apply
// progressive overload from what they ACTUALLY did, not what was planned.
// Pure and dependency-free so it can be unit-tested (see scripts/audit-logic.test.ts).

export interface SetLogRow {
  exercise_name: string;
  reps: number;
  weight_kg: number | null;
  created_at: string;
}

interface Summary {
  name: string;
  lastDay: string;
  lastSets: number;
  lastWeight: number | null;
  lastReps: number;
  bestWeight: number | null;
  bestWeightReps: number;
}

const MAX_EXERCISES = 12;

/** Groups by exercise, keeps the most recent session, and remembers the heaviest set. */
export function summarisePerformance(rows: SetLogRow[]): Summary[] {
  const byName = new Map<string, SetLogRow[]>();
  for (const r of rows) {
    if (!r.exercise_name || r.reps <= 0) continue; // a 0-rep log is a missed set, not data
    const key = r.exercise_name.trim();
    const list = byName.get(key) ?? [];
    list.push(r);
    byName.set(key, list);
  }

  const out: Summary[] = [];
  for (const [name, list] of byName) {
    list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const lastDay = list[0].created_at.slice(0, 10);
    const lastSession = list.filter((r) => r.created_at.slice(0, 10) === lastDay);

    // Representative set of the last session: the heaviest, ties broken by reps
    const top = [...lastSession].sort(
      (a, b) => (b.weight_kg ?? 0) - (a.weight_kg ?? 0) || b.reps - a.reps,
    )[0];

    const weighted = list.filter((r) => (r.weight_kg ?? 0) > 0);
    const best = weighted.sort((a, b) => (b.weight_kg ?? 0) - (a.weight_kg ?? 0) || b.reps - a.reps)[0];

    out.push({
      name,
      lastDay,
      lastSets: lastSession.length,
      lastWeight: top.weight_kg && top.weight_kg > 0 ? top.weight_kg : null,
      lastReps: top.reps,
      bestWeight: best?.weight_kg ?? null,
      bestWeightReps: best?.reps ?? 0,
    });
  }

  return out.sort((a, b) => b.lastDay.localeCompare(a.lastDay)).slice(0, MAX_EXERCISES);
}

/** The prompt block, or "" when there is nothing logged (then the AI just uses the profile). */
export function buildPerformanceContext(rows: SetLogRow[]): string {
  const items = summarisePerformance(rows);
  if (items.length === 0) return "";

  const lines = items.map((s) => {
    if (s.lastWeight != null) {
      // Comfortable at 10+ reps -> add a small load; otherwise earn more reps first
      const next =
        s.lastReps >= 10
          ? `target ${Math.round((s.lastWeight + 2.5) * 10) / 10} kg for ~8-10 reps`
          : `keep ${s.lastWeight} kg and aim for ${s.lastReps + 1}-${s.lastReps + 2} reps`;
      const best =
        s.bestWeight != null && s.bestWeight > s.lastWeight ? `; best ever ${s.bestWeight} kg x ${s.bestWeightReps}` : "";
      return `- ${s.name}: last ${s.lastWeight} kg x ${s.lastReps} (${s.lastSets} sets logged)${best}. Progression: ${next}.`;
    }
    return `- ${s.name}: last ${s.lastReps} reps per set (${s.lastSets} sets, bodyweight). Progression: aim for ${s.lastReps + 1}-${s.lastReps + 2} reps or a harder variation.`;
  });

  return [
    "RECENT PERFORMANCE (what this person actually did - self-reported):",
    ...lines,
    "Use this for any of these exercises that appear in the workout: set the reps/load to the progression above, never jumping more than ~10% in one session. For exercises not listed, use the profile as normal. Do not invent weights for exercises with no history.",
  ].join("\n");
}
