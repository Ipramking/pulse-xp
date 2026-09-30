import {
  Barbell, PersonSimple, Wind, Leaf, Sparkle, Ghost, Compass,
  type IconProps,
} from "@phosphor-icons/react";
import type { ComponentType } from "react";

/** A flavor label derived from the user's primary (first-selected) goal -
 * cosmetic only, never used for workout difficulty or matchmaking. Falls
 * back to "Adventurer" when no goals are set. */
export interface PlayerClass {
  name: string;
  icon: ComponentType<IconProps>;
  color: string;
}

const CLASS_BY_GOAL: Record<string, PlayerClass> = {
  strength: { name: "Berserker", icon: Barbell, color: "text-primary" },
  calisthenics: { name: "Monk", icon: PersonSimple, color: "text-orange-400" },
  cardio: { name: "Ranger", icon: Wind, color: "text-rose-400" },
  flexibility: { name: "Ascetic", icon: Leaf, color: "text-green-400" },
  yoga: { name: "Mystic", icon: Sparkle, color: "text-violet-400" },
  weight_loss: { name: "Phantom", icon: Ghost, color: "text-amber-400" },
  general_fitness: { name: "Adventurer", icon: Compass, color: "text-cyan-400" },
};

const DEFAULT_CLASS: PlayerClass = CLASS_BY_GOAL.general_fitness;

export function getPlayerClass(goals?: string[] | null, workoutGoal?: string | null): PlayerClass {
  const primary = (goals && goals.length > 0 ? goals[0] : workoutGoal) || "";
  return CLASS_BY_GOAL[primary] ?? DEFAULT_CLASS;
}
