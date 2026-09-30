/** Hunter rank derived from the player's account level (Solo Leveling-style
 * E through S progression) — separate from the onboarding fitness-level
 * pick, which only calibrates the very first workouts.
 *
 * SS/SSS sit above the level-derived scale and come from
 * user_progression.special_rank instead: SS is earned via a real
 * eligibility check (see check_ss_eligibility RPC), SSS is only ever set by
 * an admin. Pass that column's value as `specialRank` to override the
 * level-derived letter — existing call sites that don't pass it are
 * unaffected. */

export interface HunterRank {
  letter: "E" | "D" | "C" | "B" | "A" | "S" | "SS" | "SSS";
  title: string;
}

const RANK_THRESHOLDS: { minLevel: number; letter: HunterRank["letter"]; title: string }[] = [
  { minLevel: 41, letter: "S", title: "Monarch" },
  { minLevel: 26, letter: "A", title: "Ace Hunter" },
  { minLevel: 16, letter: "B", title: "Elite Hunter" },
  { minLevel: 9, letter: "C", title: "Hunter" },
  { minLevel: 4, letter: "D", title: "Awakened" },
  { minLevel: 1, letter: "E", title: "Novice" },
];

const SPECIAL_RANKS: Record<"SS" | "SSS", HunterRank> = {
  SS:  { letter: "SS",  title: "Sovereign" },
  SSS: { letter: "SSS", title: "Ruler" },
};

export function getHunterRank(level: number, specialRank?: "SS" | "SSS" | null): HunterRank {
  if (specialRank && SPECIAL_RANKS[specialRank]) return SPECIAL_RANKS[specialRank];
  const match = RANK_THRESHOLDS.find((r) => level >= r.minLevel);
  return match ? { letter: match.letter, title: match.title } : { letter: "E", title: "Novice" };
}
