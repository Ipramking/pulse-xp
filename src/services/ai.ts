import { generateFallbackWorkout } from "@/utils/fallbackWorkout";
import { toast } from "sonner";
import { getExercisePool } from "@/lib/exerciseTiers";
import { supabase } from "@/integrations/supabase/client";

export interface FoodAnalysis {
  food_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  serving_size: string;
  burn_estimates: {
    walking_minutes: number;
    jogging_minutes: number;
    hiit_minutes: number;
  };
}

export const analyzeFood = async (imageBase64: string): Promise<FoodAnalysis | null> => {
  try {
    const { data, error } = await supabase.functions.invoke("analyze-food", {
      body: { imageBase64 },
    });

    if (error) throw error;
    if (!data?.analysis) throw new Error("Empty analysis response");

    return data.analysis as FoodAnalysis;
  } catch (err) {
    console.error("Food analysis failed:", err);
    toast.error("Could not analyze food. Please try again or enter manually.");
    return null;
  }
};

export interface WorkoutPreferences {
  intensity: "light" | "balanced" | "hard";
  duration: number;
  focus: "full_body" | "upper" | "lower" | "cardio" | "mobility" | "calisthenics";
  mood: "energetic" | "tired" | "stressed" | "neutral";
}

export interface WorkoutRequest {
  userProfile: {
    fitness_level?: string;
    workout_goal?: string;
    workout_location?: string;
  } | null;
  timeSlot: string;
  preferences?: WorkoutPreferences;
}

export const generateAIWorkout = async ({ userProfile, timeSlot, preferences }: WorkoutRequest) => {
  const level = userProfile?.fitness_level || "beginner";
  const goal = preferences?.focus === "calisthenics" ? "calisthenics" : userProfile?.workout_goal;

  try {
    const { data, error } = await supabase.functions.invoke("generate-workout", {
      body: {
        timeSlot,
        preferences,
        // Progressive exercise pool for this fitness level — the server builds
        // the prompt but the tier list lives client-side in exerciseTiers.ts
        allowedExercises: getExercisePool(level, goal),
      },
    });

    if (error) throw error;
    if (!data?.workout) throw new Error(data?.error || "Empty workout response");

    return data.workout;
  } catch (error) {
    console.error("AI workout generation failed:", error);
    toast.error("AI generation unavailable. Using offline workout.");
    return generateFallbackWorkout(timeSlot as Parameters<typeof generateFallbackWorkout>[0], userProfile);
  }
};
