import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/pulse/GlassCard";
import { Barbell, Check, CaretRight } from "@phosphor-icons/react";

interface Workout {
  id: string;
  title: string;
  description: string;
  exercises: Array<{ name: string; sets: number; reps: number; rest: number }>;
  duration_minutes: number;
  is_completed: boolean;
}

interface WorkoutCardProps {
  workout: Workout;
  badge?: React.ReactNode;
}

export const WorkoutCard = ({ workout, badge }: WorkoutCardProps) => {
  const navigate = useNavigate();

  return (
    <GlassCard
      hover
      glow={!workout.is_completed}
      onClick={() => !workout.is_completed && navigate(`/workout/${workout.id}`)}
      className={workout.is_completed ? "opacity-75" : ""}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className={`p-3 rounded-xl ${workout.is_completed ? "bg-success/10" : "bg-primary/10"}`}>
            {workout.is_completed
              ? <Check className="w-6 h-6 text-success" />
              : <Barbell className="w-6 h-6 text-primary" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold">{workout.title}</h3>
              {badge}
              {workout.is_completed && (
                <span className="text-xs bg-success/20 text-success px-2 py-0.5 rounded-full">
                  Completed
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{workout.description}</p>
            <p className="text-xs text-muted-foreground mt-2">
              {workout.exercises?.length || 0} exercises · {workout.duration_minutes} min
            </p>
          </div>
        </div>
        {!workout.is_completed && <CaretRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />}
      </div>
    </GlassCard>
  );
};
