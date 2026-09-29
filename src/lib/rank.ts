/** Hunter rank derived from the player's account level (Solo Leveling-style
 * E through S progression) — separate from the onboarding fitness-level
 * pick, which only calibrates the very first workouts. */

export interface HunterRank {
  letter: "E" | "D" | "C" | "B" | "A" | "S";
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

export function getHunterRank(level: number): HunterRank {
  const match = RANK_THRESHOLDS.find((r) => level >= r.minLevel);
  return match ? { letter: match.letter, title: match.title } : { letter: "E", title: "Novice" };
}
