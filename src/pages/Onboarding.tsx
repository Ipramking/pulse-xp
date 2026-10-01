import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Barbell, Heart, Fire, Leaf, Target, House, Buildings, Tree, ArrowRight,
  Check, PersonSimple, Sparkle, Crown, GenderMale, GenderFemale,
} from "@phosphor-icons/react";

type Step = "gender" | "rank" | "goals" | "location" | "equipment" | "days";

// One input among many for the personalization engine (see
// supabase/functions/_shared/personalization.ts) - never the sole
// determinant of workout difficulty. Nullable/skippable by design.
const GENDERS = [
  { value: "male", label: "Male", icon: GenderMale, color: "text-blue-400", bg: "bg-blue-500/10" },
  { value: "female", label: "Female", icon: GenderFemale, color: "text-pink-400", bg: "bg-pink-500/10" },
] as const;

// F-S rank preference. Purely a workout-difficulty starting point - never
// touches earned rank/level/XP (see src/lib/rank.ts and user_progression,
// both untouched by onboarding).
const RANKS = [
  { value: "F", label: "F-Rank — Novice", description: "Brand new to training. Bodyweight basics, longer rests, low volume.", icon: Leaf, color: "text-slate-400", bg: "bg-slate-500/10" },
  { value: "E", label: "E-Rank — Awakened", description: "Some experience. Core bodyweight movements, moderate rest.", icon: Sparkle, color: "text-green-400", bg: "bg-green-500/10" },
  { value: "D", label: "D-Rank — Trainee", description: "Comfortable with the basics, ready for more volume.", icon: PersonSimple, color: "text-teal-400", bg: "bg-teal-500/10" },
  { value: "C", label: "C-Rank — Hunter", description: "Proven in training. Higher intensity, shorter rests.", icon: Fire, color: "text-amber-400", bg: "bg-amber-500/10" },
  { value: "B", label: "B-Rank — Veteran", description: "Strong training history. High volume, complex movements.", icon: Barbell, color: "text-orange-400", bg: "bg-orange-500/10" },
  { value: "A", label: "A-Rank — Elite", description: "Advanced athlete. Minimal rest, demanding compound work.", icon: Target, color: "text-rose-400", bg: "bg-rose-500/10" },
  { value: "S", label: "S-Rank — Monarch", description: "Peak human potential. Maximal intensity and volume.", icon: Crown, color: "text-primary", bg: "bg-primary/10" },
] as const;

// fitness_level stays populated too (older code paths still read it) via
// this coarse mapping from the finer F-S selection.
const rankToFitnessLevel: Record<string, "beginner" | "intermediate" | "advanced"> = {
  F: "beginner", E: "beginner",
  D: "intermediate", C: "intermediate",
  B: "advanced", A: "advanced", S: "advanced",
};

const workoutGoals = [
  { value: "strength", label: "Build Strength", description: "Get stronger & gain muscle", icon: Barbell, color: "text-primary", bg: "bg-primary/10" },
  { value: "calisthenics", label: "Calisthenics", description: "Master bodyweight skills & control", icon: PersonSimple, color: "text-orange-400", bg: "bg-orange-500/10" },
  { value: "cardio", label: "Cardio & Endurance", description: "Improve stamina & heart health", icon: Heart, color: "text-rose-400", bg: "bg-rose-500/10" },
  { value: "flexibility", label: "Flexibility & Mobility", description: "Move better & reduce injury", icon: Leaf, color: "text-green-400", bg: "bg-green-500/10" },
  { value: "yoga", label: "Yoga", description: "Breath, balance & mindful movement", icon: Sparkle, color: "text-violet-400", bg: "bg-violet-500/10" },
  { value: "weight_loss", label: "Fat Loss", description: "Burn calories & get lean", icon: Fire, color: "text-amber-400", bg: "bg-amber-500/10" },
  { value: "general_fitness", label: "General Fitness", description: "Stay healthy & active", icon: Target, color: "text-cyan-400", bg: "bg-cyan-500/10" },
];

const workoutLocations = [
  { value: "home", label: "At Home", description: "No equipment needed", icon: House, color: "text-primary", bg: "bg-primary/10" },
  { value: "gym", label: "At the Gym", description: "Full equipment access", icon: Buildings, color: "text-violet-400", bg: "bg-violet-500/10" },
  { value: "outdoor", label: "Outdoors", description: "Parks & open spaces", icon: Tree, color: "text-green-400", bg: "bg-green-500/10" },
];

const equipmentByLocation: Record<"home" | "outdoor", string[]> = {
  home: [
    "No equipment / bodyweight only", "Dumbbells", "Barbell & weight plates",
    "Resistance bands", "Pull-up bar", "Kettlebells", "Bench",
    "Adjustable weights", "Cable equipment", "Treadmill or exercise bike",
  ],
  outdoor: [
    "Bodyweight only", "Pull-up bars / calisthenics station", "Resistance bands",
    "Dumbbells", "Kettlebells", "Weighted vest",
  ],
};

const weekDays = [
  { value: 0, label: "S", full: "Sun" },
  { value: 1, label: "M", full: "Mon" },
  { value: 2, label: "T", full: "Tue" },
  { value: 3, label: "W", full: "Wed" },
  { value: 4, label: "T", full: "Thu" },
  { value: 5, label: "F", full: "Fri" },
  { value: 6, label: "S", full: "Sat" },
];

const stepMeta: Record<Step, { title: string; subtitle: string }> = {
  gender:    { title: "Tell us about you",           subtitle: "Helps personalize your training alongside your goals, experience, and equipment — never the only factor" },
  rank:      { title: "Choose your starting rank",  subtitle: "How intense should your quests be? This shapes workout difficulty only — your hunter rank is still earned from zero." },
  goals:     { title: "What are your goals?",        subtitle: "Pick as many as apply — the System will combine them" },
  location:  { title: "Where do you train?",         subtitle: "We'll pick exercises that fit your setup" },
  equipment: { title: "What do you have access to?", subtitle: "Pick everything available — more options, better workouts" },
  days:      { title: "Which days work best?",       subtitle: "Pick your preferred workout days" },
};

interface OptionCardProps {
  selected: boolean;
  onClick: () => void;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  label: string;
  description?: string;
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
      {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
    </div>
    {selected && (
      <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
    )}
  </button>
);

const EquipmentChip = ({ selected, onClick, label }: { selected: boolean; onClick: () => void; label: string }) => (
  <button
    onClick={onClick}
    className={cn(
      "px-3.5 py-2.5 rounded-xl text-sm font-medium text-left transition-all duration-200 border",
      selected
        ? "bg-primary/15 border-primary/50 text-primary"
        : "glass-card border-transparent hover:border-primary/30"
    )}
  >
    <span className="inline-flex items-center gap-2">
      {selected && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
      {label}
    </span>
  </button>
);

const Onboarding = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [gender, setGender] = useState("");
  const [rank, setRank] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [location, setLocation] = useState("");
  const [equipment, setEquipment] = useState<string[]>([]);
  const [preferredDays, setPreferredDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [saving, setSaving] = useState(false);

  // Gym assumes full equipment access, so the equipment step only applies
  // to home/outdoor - the step list (and progress bar) adapts accordingly.
  const needsEquipmentStep = location === "home" || location === "outdoor";
  const STEPS: Step[] = needsEquipmentStep
    ? ["gender", "rank", "goals", "location", "equipment", "days"]
    : ["gender", "rank", "goals", "location", "days"];

  const [step, setStep] = useState<Step>("gender");
  const currentStepIndex = STEPS.indexOf(step);
  const meta = stepMeta[step];

  const toggleGoal = (value: string) =>
    setGoals((prev) => (prev.includes(value) ? prev.filter((g) => g !== value) : [...prev, value]));

  const toggleEquipment = (value: string) =>
    setEquipment((prev) => (prev.includes(value) ? prev.filter((e) => e !== value) : [...prev, value]));

  const toggleDay = (day: number) =>
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );

  const finish = async () => {
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      gender: (gender || null) as "male" | "female" | null,
      starting_rank_preference: rank as "F" | "E" | "D" | "C" | "B" | "A" | "S",
      fitness_level: rankToFitnessLevel[rank],
      goals,
      workout_goal: goals[0] as "strength" | "calisthenics" | "cardio" | "flexibility" | "weight_loss" | "general_fitness",
      workout_location: location as "home" | "gym" | "outdoor",
      equipment: needsEquipmentStep ? equipment : null,
      preferred_days: preferredDays,
      onboarding_completed: true,
    }).eq("user_id", user?.id);
    setSaving(false);
    if (error) {
      console.error("Onboarding save failed:", error);
      toast.error("Couldn't save your setup. Check your connection and try again.");
      return;
    }
    sessionStorage.setItem("just_completed_onboarding", "true");
    navigate("/home", { replace: true });
  };

  const handleNext = async () => {
    if (step === "gender") return setStep("rank"); // optional - proceeds with or without a selection
    if (step === "rank" && rank) return setStep("goals");
    if (step === "goals" && goals.length > 0) return setStep("location");
    if (step === "location" && location) {
      return setStep(needsEquipmentStep ? "equipment" : "days");
    }
    if (step === "equipment" && equipment.length > 0) return setStep("days");
    if (step === "days") return finish();
  };

  const canProceed =
    step === "gender" ||
    (step === "rank" && !!rank) ||
    (step === "goals" && goals.length > 0) ||
    (step === "location" && !!location) ||
    (step === "equipment" && equipment.length > 0) ||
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
            {currentStepIndex + 1}/{STEPS.length}
          </span>
        </div>

        {/* Step header */}
        <div className="mb-6 animate-fade-in">
          <h1 className="text-2xl font-bold">{meta.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{meta.subtitle}</p>
        </div>

        {/* Step content */}
        <div className="flex-1 space-y-3 animate-slide-up overflow-y-auto">

          {step === "gender" && (
            <>
              {GENDERS.map((opt) => (
                <OptionCard
                  key={opt.value}
                  selected={gender === opt.value}
                  onClick={() => setGender(opt.value)}
                  icon={opt.icon}
                  iconColor={opt.color}
                  iconBg={opt.bg}
                  label={opt.label}
                />
              ))}
              <button
                onClick={() => setGender("")}
                className="w-full text-sm text-muted-foreground hover:text-foreground py-2 transition-colors"
              >
                Prefer not to say
              </button>
            </>
          )}

          {step === "rank" && RANKS.map((opt) => (
            <OptionCard
              key={opt.value}
              selected={rank === opt.value}
              onClick={() => setRank(opt.value)}
              icon={opt.icon}
              iconColor={opt.color}
              iconBg={opt.bg}
              label={opt.label}
              description={opt.description}
            />
          ))}

          {step === "goals" && workoutGoals.map((opt) => (
            <OptionCard
              key={opt.value}
              selected={goals.includes(opt.value)}
              onClick={() => toggleGoal(opt.value)}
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

          {step === "equipment" && needsEquipmentStep && (
            <div className="grid grid-cols-2 gap-2.5">
              {equipmentByLocation[location as "home" | "outdoor"].map((item) => (
                <EquipmentChip
                  key={item}
                  label={item}
                  selected={equipment.includes(item)}
                  onClick={() => toggleEquipment(item)}
                />
              ))}
            </div>
          )}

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
