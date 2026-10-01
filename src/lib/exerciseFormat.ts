// AI-generated exercises are loosely shaped: timed/hold work (yoga poses,
// planks, stretches) often arrives with no `reps` at all, or with the hold
// time under another key. Normalise once at load so no screen ever renders
// "undefined reps".

interface LooseExercise {
  name: string;
  sets?: number | string;
  reps?: number | string | null;
  rest?: number | string;
  duration?: number | string;
  duration_seconds?: number | string;
  hold_seconds?: number | string;
  time?: number | string;
  [key: string]: unknown;
}

const asNumber = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

export function normalizeExercise<T extends LooseExercise>(ex: T): T & { sets: number; reps: number | string; rest: number } {
  let reps: number | string | null | undefined = ex.reps;

  if (reps === undefined || reps === null || reps === "") {
    const seconds = asNumber(ex.hold_seconds) ?? asNumber(ex.duration_seconds) ?? asNumber(ex.duration) ?? asNumber(ex.time);
    // No rep count and no duration at all: a short timed hold is the safest
    // reading for the poses/stretches that cause this.
    reps = `${seconds ?? 30}s`;
  } else if (typeof reps === "string" && /^\d+(\.\d+)?$/.test(reps.trim())) {
    reps = parseFloat(reps);
  }

  return {
    ...ex,
    sets: asNumber(ex.sets) ?? 1,
    reps,
    rest: asNumber(ex.rest) ?? 0,
  };
}

/** "12" -> "12 reps", "30s" / "10 each side" -> unchanged. */
export function formatReps(reps: number | string): string {
  if (typeof reps === "number") return `${reps} reps`;
  return /[a-zA-Z]/.test(reps) ? reps : `${reps} reps`;
}
