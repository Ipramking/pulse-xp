import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { GlassInput } from "@/components/pulse/GlassInput";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { SectionLabel } from "@/components/pulse/SectionLabel";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Trash, DotsSixVertical, MagnifyingGlass, Barbell, FloppyDisk, Play } from "@phosphor-icons/react";
import { toast } from "sonner";

interface ExerciseItem {
  id: string;
  name: string;
  sets: number;
  reps: number;
  rest: number;
  thumbnail_url?: string;
}

interface ExerciseMedia {
  exercise_name: string;
  thumbnail_url: string | null;
}

const WorkoutBuilder = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [workoutName, setWorkoutName] = useState("");
  const [description, setDescription] = useState("");
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ExerciseMedia[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      searchExercises();
    } else {
      setSearchResults([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [searchQuery]);

  const searchExercises = async () => {
    setIsSearching(true);
    const { data } = await supabase
      .from("exercise_media")
      .select("exercise_name, thumbnail_url")
      .ilike("exercise_name", `%${searchQuery}%`)
      .limit(10);
    setSearchResults(data || []);
    setIsSearching(false);
  };

  const addExercise = (exercise: ExerciseMedia) => {
    const newExercise: ExerciseItem = {
      id: `${Date.now()}-${Math.random()}`,
      name: exercise.exercise_name,
      sets: 3,
      reps: 10,
      rest: 30,
      thumbnail_url: exercise.thumbnail_url || undefined,
    };
    setExercises([...exercises, newExercise]);
    setSearchQuery("");
    setSearchResults([]);
    toast.success(`Added ${exercise.exercise_name}`);
  };

  const removeExercise = (id: string) => {
    setExercises(exercises.filter((e) => e.id !== id));
  };

  const updateExercise = (id: string, field: keyof ExerciseItem, value: number) => {
    setExercises(
      exercises.map((e) => (e.id === id ? { ...e, [field]: value } : e))
    );
  };

  const calculateDuration = () => {
    return exercises.reduce((total, ex) => {
      const setTime = ex.reps * 3; // ~3 seconds per rep
      const totalSetTime = ex.sets * setTime;
      const totalRestTime = (ex.sets - 1) * ex.rest;
      return total + totalSetTime + totalRestTime;
    }, 0);
  };

  const saveWorkout = async () => {
    if (!workoutName.trim()) {
      toast.error("Please enter a workout name");
      return;
    }
    if (exercises.length === 0) {
      toast.error("Add at least one exercise");
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("custom_workouts").insert({
      user_id: user?.id,
      name: workoutName,
      description,
      exercises: exercises.map(({ id, ...rest }) => rest),
      estimated_duration: Math.ceil(calculateDuration() / 60),
      difficulty: "intermediate",
    });

    if (error) {
      toast.error("Failed to save workout");
    } else {
      toast.success("Workout saved!");
      navigate("/home");
    }
    setSaving(false);
  };

  const startWorkout = async () => {
    if (exercises.length === 0) {
      toast.error("Add at least one exercise");
      return;
    }

    // Create a temporary workout and start it
    const { data, error } = await supabase
      .from("workouts")
      .insert({
        user_id: user?.id,
        title: workoutName || "Custom Workout",
        exercises: exercises.map(({ id, ...rest }) => rest),
        difficulty: "intermediate",
        duration_minutes: Math.ceil(calculateDuration() / 60),
        scheduled_for: new Date().toISOString().split("T")[0],
      })
      .select()
      .single();

    if (error || !data) {
      toast.error("Failed to start workout");
      return;
    }

    navigate(`/workout/${data.id}`);
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8 pb-24">
      <PageAmbient variant="primary" />
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <PageHeader
          title="Build Workout"
          subtitle="Create your custom routine"
        />

        {/* Workout Details */}
        <GlassCard className="animate-slide-up">
          <div className="space-y-4">
            <GlassInput
              label="Workout Name"
              placeholder="e.g., Full Body Blast"
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
            />
            <GlassInput
              label="Description (optional)"
              placeholder="What's this workout about?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </GlassCard>

        {/* Exercise Search */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "100ms" }}>
          <h3 className="font-medium mb-3 flex items-center gap-2">
            <MagnifyingGlass className="w-4 h-4" />
            Add Exercises
          </h3>
          <div className="relative">
            <input
              type="text"
              placeholder="Search exercises... or type any name"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border focus:border-primary focus:outline-none transition-colors"
            />
            {isSearching && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl p-3 text-sm text-muted-foreground text-center">
                Searching…
              </div>
            )}
            {!isSearching && searchQuery.length >= 2 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-lg max-h-64 overflow-y-auto z-10">
                {searchResults.map((exercise) => (
                  <button
                    key={exercise.exercise_name}
                    onClick={() => addExercise(exercise)}
                    className="w-full px-4 py-3 text-left hover:bg-muted transition-colors flex items-center gap-3"
                  >
                    {exercise.thumbnail_url ? (
                      <img src={exercise.thumbnail_url} alt={exercise.exercise_name} className="w-10 h-10 rounded-lg object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Barbell className="w-5 h-5 text-primary" />
                      </div>
                    )}
                    <span>{exercise.exercise_name}</span>
                  </button>
                ))}
                {/* Always show "add custom" option when searching */}
                <button
                  onClick={() => addExercise({ exercise_name: searchQuery.trim(), thumbnail_url: null })}
                  className="w-full px-4 py-3 text-left hover:bg-primary/10 transition-colors flex items-center gap-3 border-t border-border/50"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Plus className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <span className="font-medium">Add "{searchQuery.trim()}"</span>
                    <p className="text-xs text-muted-foreground">Custom exercise</p>
                  </div>
                </button>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Can't find an exercise? Type the name and tap "Add" to create a custom one.
          </p>
        </GlassCard>

        {/* Exercise List */}
        <div className="space-y-3 animate-slide-up" style={{ animationDelay: "200ms" }}>
          <SectionLabel>
            Exercises ({exercises.length})
            {exercises.length > 0 && (
              <span className="text-muted-foreground ml-2 normal-case tracking-normal font-normal text-xs">
                ~{Math.ceil(calculateDuration() / 60)} min
              </span>
            )}
          </SectionLabel>

          {exercises.length === 0 ? (
            <GlassCard className="text-center py-8">
              <Barbell className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground">No exercises yet</p>
              <p className="text-sm text-muted-foreground">Search above to add exercises</p>
            </GlassCard>
          ) : (
            exercises.map((exercise, index) => (
              <GlassCard key={exercise.id} className="relative">
                <div className="flex items-start gap-3">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <DotsSixVertical className="w-4 h-4" />
                    <span className="text-sm font-medium">{index + 1}</span>
                  </div>

                  <div className="flex-1">
                    <p className="font-medium mb-3">{exercise.name}</p>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-xs text-muted-foreground">Sets</label>
                        <input
                          type="number"
                          min={1}
                          value={exercise.sets}
                          onChange={(e) =>
                            updateExercise(exercise.id, "sets", parseInt(e.target.value) || 1)
                          }
                          className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Reps</label>
                        <input
                          type="number"
                          min={1}
                          value={exercise.reps}
                          onChange={(e) =>
                            updateExercise(exercise.id, "reps", parseInt(e.target.value) || 1)
                          }
                          className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Rest (s)</label>
                        <input
                          type="number"
                          min={5}
                          step={5}
                          value={exercise.rest}
                          onChange={(e) =>
                            updateExercise(exercise.id, "rest", parseInt(e.target.value) || 30)
                          }
                          className="w-full px-2 py-1 rounded-lg bg-muted/50 border border-border text-center"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => removeExercise(exercise.id)}
                    className="p-2 rounded-lg hover:bg-destructive/10 text-destructive transition-colors"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </GlassCard>
            ))
          )}
        </div>

        {/* Action Buttons */}
        {exercises.length > 0 && (
          <div className="flex gap-3 animate-fade-in">
            <GlowButton
              variant="secondary"
              className="flex-1"
              onClick={saveWorkout}
              loading={saving}
            >
              <FloppyDisk className="w-4 h-4 mr-2" />
              Save
            </GlowButton>
            <GlowButton className="flex-1" onClick={startWorkout}>
              <Play className="w-4 h-4 mr-2" />
              Start Now
            </GlowButton>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkoutBuilder;
