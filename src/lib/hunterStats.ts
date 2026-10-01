// STR / AGI / VIT stat sheet derived from completed workouts.
//
// Workouts are AI-generated with free-form exercise names, so there is no
// pre-tagged library to read stats from. Rather than spend an AI call per
// exercise (cost + latency at scale), classify by name with a deterministic
// keyword map: works on all existing history, costs nothing, and is easy to
// extend. Each exercise splits its "points" across stats by weight.
//
//  STR - strength: loaded/pushing/pulling/lower-body force work
//  AGI - agility: explosive, plyometric, fast-footed, coordination work
//  VIT - vitality: endurance, holds, mobility, yoga, recovery

export interface StatWeights { str: number; agi: number; vit: number }
export interface HunterStats { str: number; agi: number; vit: number }

const RULES: { pattern: RegExp; weights: StatWeights }[] = [
  // Explosive / plyometric first - "jump squat" should read as agility, not strength
  { pattern: /jump|burpee|sprint|skater|box|hop|bound|plyo|high knees?|jacks?|shuffle|lateral|kick|dance|agility|mountain climber|speed|leap/i, weights: { str: 0.15, agi: 0.65, vit: 0.2 } },
  // Mobility / yoga / recovery
  { pattern: /yoga|pose|stretch|flow|mobility|cobra|child|pigeon|warrior|cat.?cow|downward|breath|fold|twist|flexib|foam|sun salutation|savasana|hip opener/i, weights: { str: 0.05, agi: 0.15, vit: 0.8 } },
  // Endurance / cardio
  { pattern: /run|jog|cardio|bike|cycl|swim|walk|row(ing)? machine|elliptical|treadmill|stair|endurance|hiit|circuit/i, weights: { str: 0.1, agi: 0.25, vit: 0.65 } },
  // Static holds / core stability lean vitality + strength
  { pattern: /plank|hollow|l-?sit|wall sit|hold|bridge|dead bug|bird dog/i, weights: { str: 0.4, agi: 0.1, vit: 0.5 } },
  // Heavy / compound strength
  { pattern: /squat|deadlift|press|bench|push.?up|pull.?up|chin.?up|row|dip|curl|lunge|thrust|carry|clean|snatch|raise|extension|crunch|sit.?up|rotation|pistol|muscle.?up|handstand/i, weights: { str: 0.75, agi: 0.1, vit: 0.15 } },
];

const DEFAULT_WEIGHTS: StatWeights = { str: 0.5, agi: 0.2, vit: 0.3 };

export function classifyExercise(name: string): StatWeights {
  for (const rule of RULES) {
    if (rule.pattern.test(name)) return rule.weights;
  }
  return DEFAULT_WEIGHTS;
}

interface ExerciseLike {
  name?: string;
  sets?: number | string;
  reps?: number | string | null;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Effort points for one exercise: sets x reps, with timed holds ("30s") scaled
 * to roughly one rep per 3 seconds. */
function exercisePoints(ex: ExerciseLike): number {
  const sets = num(ex.sets) ?? 1;
  let reps: number;
  if (typeof ex.reps === "string" && /s\b|sec/i.test(ex.reps)) {
    reps = (num(ex.reps) ?? 30) / 3;
  } else {
    reps = num(ex.reps) ?? 10;
  }
  return Math.max(0, sets * reps);
}

export function computeHunterStats(workouts: { exercises?: unknown }[]): HunterStats {
  let str = 0;
  let agi = 0;
  let vit = 0;

  for (const w of workouts) {
    if (!Array.isArray(w.exercises)) continue;
    for (const ex of w.exercises as ExerciseLike[]) {
      if (!ex?.name) continue;
      const pts = exercisePoints(ex);
      const wts = classifyExercise(ex.name);
      str += pts * wts.str;
      agi += pts * wts.agi;
      vit += pts * wts.vit;
    }
  }

  // sqrt curve: early workouts move the needle visibly, later gains slow down
  const toStat = (points: number) => 10 + Math.floor(Math.sqrt(points) * 2.5);
  return { str: toStat(str), agi: toStat(agi), vit: toStat(vit) };
}
