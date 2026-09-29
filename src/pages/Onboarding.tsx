import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { Barbell, Heart, Fire, Leaf, Target, House, Buildings, Tree, ArrowRight, Check, PersonSimple } from "@phosphor-icons/react";

type Step = "fitness" | "goal" | "location" | "days";

const fitnessLevels = [
  { value: "beginner", label: "E-Rank Awakened", description: "Just starting your hunter journey", icon: Leaf, color: "text-green-400", bg: "bg-green-500/10" },
  { value: "intermediate", label: "C-Rank Hunter", description: "Proven in battle, still climbing", icon: Fire, color: "text-amber-400", bg: "bg-amber-500/10" },
  { value: "advanced", label: "S-Rank Monarch", description: "Peak human potential", icon: Target, color: "text-primary", bg: "bg-primary/10" },
];

const workoutGoals = [
  { value: "strength", label: "Build Strength", description: "Get stronger & gain muscle", icon: Barbell, color: "text-primary", bg: "bg-primary/10" },
  { value: "calisthenics", label: "Calisthenics", description: "Master bodyweight skills & control", icon: PersonSimple, color: "text-orange-400", bg: "bg-orange-500/10" },
  { value: "cardio", label: "Cardio & Endurance", description: "Improve stamina & heart health", icon: Heart, color: "text-rose-400", bg: "bg-rose-500/10" },
  { value: "flexibility", label: "Flexibility", description: "Move better & reduce injury", icon: Leaf, color: "text-green-400", bg: "bg-green-500/10" },
  { value: "weight_loss", label: "Weight Loss", description: "Burn calories & get lean", icon: Fire, color: "text-amber-400", bg: "bg-amber-500/10" },
  { value: "general_fitness", label: "General Fitness", description: "Stay healthy & active", icon: Target, color: "text-cyan-400", bg: "bg-cyan-500/10" },
];

const workoutLocations = [
  { value: "home", label: "At Home", description: "No equipment needed", icon: House, color: "text-primary", bg: "bg-primary/10" },
  { value: "gym", label: "At the Gym", description: "Full equipment access", icon: Buildings, color: "text-violet-400", bg: "bg-violet-500/10" },
  { value: "outdoor", label: "Outdoors", description: "Parks & open spaces", icon: Tree, color: "text-green-400", bg: "bg-green-500/10" },
];

const weekDays = [
  { value: 0, label: "S", full: "Sun" },
  { value: 1, label: "M", full: "Mon" },
  { value: 2, label: "T", full: "Tue" },
  { value: 3, label: "W", full: "Wed" },
  { value: 4, label: "T", full: "Thu" },
  { value: 5, label: "F", full: "Fri" },
  { value: 6, label: "S", full: "Sat" },
];

const stepMeta: Record<Step, { title: string; subtitle: string; step: number }> = {
  fitness: { title: "What's your starting rank?", subtitle: "The System calibrates quests to your rank", step: 1 },
  goal:    { title: "What's your primary goal?",  subtitle: "Choose what matters most to you",   step: 2 },
  location:{ title: "Where do you work out?",     subtitle: "We'll pick the right exercises",     step: 3 },
  days:    { title: "Which days work best?",       subtitle: "Pick your preferred workout days",   step: 4 },
};

const STEPS: Step[] = ["fitness", "goal", "location", "days"];

interface OptionCardProps {
  selected: boolean;
  onClick: () => void;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  label: string;
  description: string;
}

const OptionCard = ({ selected, onClick, icon: Icon, iconColor, iconBg, label, description }: OptionCardProps) => (
  <button
    onClick={onClick}
    className={cn(
      "w-full glass-card p-4 flex items-center gap-4 text-left transition-all duration-200 card-lift",
      selected && "border-primary/50 shadow-[0_0_20px_hsl(var(--primary)/0.12)]"
    )}
  >
    <div className={cn("p-3 rounded-xl flex-shrink-0 transition-all duration-200", selected ? "bg-primary/15" : iconBg)}>
      {selected
        ? <Check className="w-5 h-5 text-primary" />
        : <Icon className={cn("w-5 h-5", iconColor)} />}
    </div>
    <div className="flex-1 min-w-0">
      <p className={cn("font-semibold text-sm transition-colors", selected && "text-primary")}>{label}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
    </div>
    {selected && (
      <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
    )}
  </button>
);

const Onboarding = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("fitness");
  const [fitnessLevel, setFitnessLevel] = useState("");
  const [goal, setGoal] = useState("");
  const [location, setLocation] = useState("");
  const [preferredDays, setPreferredDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [saving, setSaving] = useState(false);

  const currentStepIndex = STEPS.indexOf(step);
  const meta = stepMeta[step];

  const toggleDay = (day: number) =>
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );

  const handleNext = async () => {
    if (step === "fitness" && fitnessLevel) return setStep("goal");
    if (step === "goal" && goal) return setStep("location");
    if (step === "location" && location) return setStep("days");
    if (step === "days") {
      setSaving(true);
      const { error } = await supabase.from("profiles").update({
        fitness_level: fitnessLevel as "beginner" | "intermediate" | "advanced",
        workout_goal: goal as "strength" | "calisthenics" | "cardio" | "flexibility" | "weight_loss" | "general_fitness",
        workout_location: location as "home" | "gym" | "outdoor",
        preferred_days: preferredDays,
        onboarding_completed: true,
      }).eq("user_id", user?.id);
      setSaving(false);
      if (error) return;
      sessionStorage.setItem("just_completed_onboarding", "true");
      navigate("/home", { replace: true });
    }
  };

  const canProceed =
    (step === "fitness" && !!fitnessLevel) ||
    (step === "goal" && !!goal) ||
    (step === "location" && !!location) ||
    (step === "days" && preferredDays.length > 0);

  return (
    <div className="min-h-screen bg-background flex flex-col px-4 py-10">
      <PageAmbient variant="warm" />

      <div className="max-w-sm mx-auto w-full flex flex-col flex-1">

        {/* Step progress */}
        <div className="flex items-center gap-2 mb-8">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div className={cn(
                "h-1.5 flex-1 rounded-full transition-all duration-500",
                i <= currentStepIndex ? "bg-primary" : "bg-muted"
              )} />
            </div>
          ))}
          <span className="text-xs text-muted-foreground font-medium flex-shrink-0">
            {meta.step}/4
          </span>
        </div>

        {/* Step header */}
        <div className="mb-6 animate-fade-in">
          <h1 className="text-2xl font-bold">{meta.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{meta.subtitle}</p>
        </div>

        {/* Step content */}
        <div className="flex-1 space-y-3 animate-slide-up">

          {step === "fitness" && fitnessLevels.map((opt) => (
            <OptionCard
              key={opt.value}
              selected={fitnessLevel === opt.value}
              onClick={() => setFitnessLevel(opt.value)}
              icon={opt.icon}
              iconColor={opt.color}
              iconBg={opt.bg}
              label={opt.label}
              description={opt.description}
            />
          ))}

          {step === "goal" && workoutGoals.map((opt) => (
            <OptionCard
              key={opt.value}
              selected={goal === opt.value}
              onClick={() => setGoal(opt.value)}
              icon={opt.icon}
              iconColor={opt.color}
              iconBg={opt.bg}
              label={opt.label}
              description={opt.description}
            />
          ))}

          {step === "location" && workoutLocations.map((opt) => (
            <OptionCard
              key={opt.value}
              selected={location === opt.value}
              onClick={() => setLocation(opt.value)}
              icon={opt.icon}
              iconColor={opt.color}
              iconBg={opt.bg}
              label={opt.label}
              description={opt.description}
            />
          ))}

          {step === "days" && (
            <div className="space-y-4">
              <div className="flex justify-between gap-2">
                {weekDays.map(({ value, label, full }) => (
                  <button
                    key={value}
                    onClick={() => toggleDay(value)}
                    title={full}
                    className={cn(
                      "flex-1 aspect-square min-h-[44px] rounded-xl text-sm font-semibold transition-all duration-200",
                      preferredDays.includes(value)
                        ? "bg-primary text-primary-foreground shadow-[0_0_12px_hsl(var(--primary)/0.4)]"
                        : "glass-card hover:border-primary/30"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="glass-card p-4 text-center">
                <p className="text-2xl font-bold text-primary">{preferredDays.length}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  day{preferredDays.length !== 1 ? "s" : ""} per week selected
                </p>
              </div>
            </div>
          )}
        </div>

        {/* CTA */}
        <div className="mt-8">
          <GlowButton
            onClick={handleNext}
            disabled={!canProceed || saving}
            className="w-full"
            size="lg"
            loading={saving}
          >
            {step === "days" ? "Let's Go" : "Continue"}
            {!saving && <ArrowRight className="w-4 h-4 ml-1" />}
          </GlowButton>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
