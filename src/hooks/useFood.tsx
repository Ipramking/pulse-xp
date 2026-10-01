import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { dayBounds } from "@/lib/dayBounds";

export interface FoodLog {
  id: string;
  food_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  photo_url: string | null;
  notes: string | null;
  logged_at: string;
}

export interface DailyTotals {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
}

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;

export const useFood = (date?: string) => {
  const { user } = useAuth();
  const targetDate = date ?? new Date().toLocaleDateString("en-CA");
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [calorieGoal, setCalorieGoal] = useState(2000);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const bounds = dayBounds(targetDate);
    const [logsRes, profileRes] = await Promise.all([
      supabase
        .from("food_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_at", bounds.start)
        .lte("logged_at", bounds.end)
        .order("logged_at", { ascending: true }),
      supabase
        .from("profiles")
        .select("daily_calorie_goal")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    if (logsRes.data) setLogs(logsRes.data as FoodLog[]);
    if (profileRes.data?.daily_calorie_goal) setCalorieGoal(profileRes.data.daily_calorie_goal);
    setLoading(false);
  }, [user, targetDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const addLog = async (entry: Omit<FoodLog, "id" | "logged_at">) => {
    if (!user) return false;
    const { data, error } = await supabase
      .from("food_logs")
      .insert({ ...entry, user_id: user.id, logged_at: new Date().toISOString() })
      .select()
      .single();
    if (error) return false;
    setLogs((prev) => [...prev, data as FoodLog]);
    return true;
  };

  const deleteLog = async (id: string) => {
    const { error } = await supabase.from("food_logs").delete().eq("id", id);
    if (!error) setLogs((prev) => prev.filter((l) => l.id !== id));
    return !error;
  };

  const updateLog = async (id: string, updates: Partial<Omit<FoodLog, "id" | "logged_at">>) => {
    const { data, error } = await supabase
      .from("food_logs")
      .update(updates)
      .eq("id", id)
      .select()
      .single();
    if (error) return false;
    setLogs((prev) => prev.map((l) => (l.id === id ? (data as FoodLog) : l)));
    return true;
  };

  const updateCalorieGoal = async (goal: number) => {
    if (!user) return;
    await supabase.from("profiles").update({ daily_calorie_goal: goal }).eq("user_id", user.id);
    setCalorieGoal(goal);
  };

  const totals: DailyTotals = logs.reduce(
    (acc, log) => ({
      calories: acc.calories + log.calories,
      protein: acc.protein + Number(log.protein),
      carbs: acc.carbs + Number(log.carbs),
      fats: acc.fats + Number(log.fats),
      fiber: acc.fiber + Number(log.fiber),
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
  );

  const byMeal = MEAL_TYPES.reduce((acc, meal) => {
    acc[meal] = logs.filter((l) => l.meal_type === meal);
    return acc;
  }, {} as Record<typeof MEAL_TYPES[number], FoodLog[]>);

  return { logs, byMeal, totals, calorieGoal, loading, addLog, deleteLog, updateLog, updateCalorieGoal, refetch: fetchLogs };
};
