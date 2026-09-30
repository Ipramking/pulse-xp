// Central personalization layer for workout generation. Builds the
// profile-derived context block from a `profiles` row plus request-time
// options (focus/intensity), so every generation entry point applies the
// same rules instead of scattering `if (gender === ...)` checks around.
//
// Design principle (do not weaken this): gender is one minor input among
// many - fitness level, rank preference, goals, and equipment are what
// actually drive difficulty. Never let gender alone imply capability.

export interface PersonalizationProfile {
  fitness_level?: string | null;
  workout_goal?: string | null;
  workout_location?: string | null;
  goals?: string[] | null;
  equipment?: string[] | null;
  starting_rank_preference?: string | null;
  gender?: string | null;
}

export interface PersonalizationResult {
  level: string;
  goal: string;
  location: string;
  /** Ready-to-interpolate block combining equipment, goals, rank, and gender context. */
  contextBlock: string;
}

const GOAL_CONTEXT_MAP: Record<string, string> = {
  strength: "STRENGTH FOCUS: Prioritize progressive-overload compound movements (squats, presses, rows, deadlift-pattern variations appropriate to available equipment) with lower rep ranges (4-8) and longer rests.",
  calisthenics: "CALISTHENICS FOCUS: Prioritize bodyweight skill-progression exercises — push-up/pull-up/dip variations, static holds (plank, hollow hold, L-sit, wall handstand), and control work — over generic cardio drills. Frame benefits around building toward advanced skills (pistol squat, muscle-up, front lever, handstand push-up, planche) with sensible regressions for lower fitness levels.",
  cardio: "CARDIO/ENDURANCE FOCUS: Include higher-rep or timed-interval work, shorter rests, and movement patterns that elevate heart rate.",
  flexibility: "FLEXIBILITY/MOBILITY FOCUS: Include dynamic stretches, controlled range-of-motion work, and mobility drills (hip openers, thoracic rotations, hamstring/calf stretches) alongside any strength work.",
  yoga: "YOGA FOCUS: Prioritize yoga poses/flows (sun salutations, warrior sequences, balance poses, seated stretches), breath-linked pacing, and held static positions over conventional reps/sets. Favor longer holds and smooth transitions over explosive movement.",
  weight_loss: "FAT LOSS FOCUS: Favor higher-volume circuits, shorter rest periods, and a mix of resistance + cardio-style movements to maximize calorie expenditure while preserving muscle.",
  general_fitness: "GENERAL FITNESS FOCUS: Balanced mix of strength, mobility, and light cardio across major muscle groups.",
};

const RANK_INTENSITY_MAP: Record<string, string> = {
  F: "very light — minimal complexity, long rests, focus on form",
  E: "light — basic movements, moderate rests",
  D: "light-to-moderate — comfortable with basics, slightly higher volume",
  C: "moderate-to-hard — proven fitness, shorter rests, more complex movements",
  B: "hard — high volume, complex compound movements",
  A: "very hard — minimal rest, advanced compound work",
  S: "maximal — elite intensity and volume",
};

export function buildPersonalizationContext(
  profile: PersonalizationProfile | null | undefined,
  opts: { focus?: string } = {}
): PersonalizationResult {
  const level = profile?.fitness_level || "beginner";
  const goal = profile?.workout_goal || "general_fitness";
  const location = profile?.workout_location || "home";
  const focus = opts.focus || "full_body";

  // goals/equipment are the newer multi-select onboarding fields; fall back
  // to the old singular fields for users who onboarded before they existed.
  const goalList: string[] = Array.isArray(profile?.goals) && profile!.goals!.length > 0 ? profile!.goals! : [goal];
  const equipmentList: string[] = Array.isArray(profile?.equipment) ? profile!.equipment! : [];
  const rankPreference: string | null = profile?.starting_rank_preference || null;
  const gender: string | null = profile?.gender || null;

  // ── Goals: combine every selected goal's context rather than picking one ──
  const activeGoals = focus === "calisthenics" && !goalList.includes("calisthenics")
    ? [...goalList, "calisthenics"]
    : goalList;
  const goalContexts = [...new Set(activeGoals)].map((g) => GOAL_CONTEXT_MAP[g]).filter(Boolean);
  let goalContext = goalContexts.join("\n");
  if (goalContexts.length > 1) {
    goalContext += "\nMULTIPLE GOALS SELECTED — combine compatible training methods intelligently in the SAME workout (e.g. blend bodyweight calisthenics moves with weighted strength moves where equipment allows) rather than picking just one. Avoid duplicating near-identical exercises across goals, and balance total volume/recovery instead of maximizing every goal separately. If goals genuinely conflict, balance them rather than favoring one.";
  }

  // ── Equipment: use the real onboarding list when we have one, otherwise
  // fall back to the old blunt location-only rule for pre-existing users ──
  const hasRealEquipment = equipmentList.some((e) => !/bodyweight|no equipment/i.test(e));
  let equipmentContext = "";
  if (equipmentList.length > 0) {
    equipmentContext = hasRealEquipment
      ? `AVAILABLE EQUIPMENT: ${equipmentList.join(", ")}. Only use exercises that fit this exact equipment list (or true bodyweight moves) — never assume equipment the user didn't select.`
      : "**CRITICAL**: User selected bodyweight-only / no equipment. NO dumbbells, barbells, machines. Examples: push-ups, squats, planks, lunges, burpees, mountain climbers.";
  } else if (location === "home") {
    equipmentContext = "LOCATION: HOME. **CRITICAL**: Use ONLY bodyweight exercises. NO dumbbells, barbells, machines, or gym equipment allowed. Examples: push-ups, squats, planks, lunges, burpees, mountain climbers.";
  } else if (location === "gym") {
    equipmentContext = "LOCATION: GYM. Full equipment available: dumbbells, barbells, machines, cables, etc.";
  } else {
    equipmentContext = "LOCATION: OUTDOOR/PARK. Bodyweight + minimal equipment (pull-up bar, bench).";
  }

  // ── Onboarding rank preference: a difficulty nudge, not proof of ability ──
  const rankContext = rankPreference
    ? `RANK PREFERENCE: User selected ${rankPreference}-Rank at onboarding (${RANK_INTENSITY_MAP[rankPreference] ?? "moderate"}). Treat this as an initial difficulty preference layered on top of their fitness level — not proof of actual ability — and let it meaningfully shape exercise complexity, set/rep counts, and rest periods.`
    : "";

  // ── Gender: a minor signal only - never a difficulty determinant ──────────
  const genderContext = gender
    ? `PROFILE NOTE: User identifies as ${gender}. This is a minor personalization signal only (e.g. coaching tone) — it must NEVER be used to assume lower or higher physical capability, and must NEVER by itself make the workout easier or harder. Difficulty comes entirely from the fitness level, rank preference, goals, and equipment above, which apply identically regardless of gender.`
    : "";

  return {
    level,
    goal,
    location,
    contextBlock: [equipmentContext, goalContext, rankContext, genderContext].filter(Boolean).join("\n"),
  };
}
