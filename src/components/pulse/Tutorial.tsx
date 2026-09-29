import { useState, forwardRef } from "react";
import { GlowButton } from "./GlowButton";
import { House, User, Sparkle, NavigationArrow, X } from "@phosphor-icons/react";

interface TutorialProps {
  onComplete: () => void;
}

const steps = [
  {
    title: "Welcome to PULSE!",
    description: "Your personal AI-powered fitness companion. Let's show you around.",
    icon: Sparkle,
  },
  {
    title: "Your Dashboard",
    description: "Generate workouts for morning, afternoon, or night. Track your daily streak and progress here.",
    icon: House,
  },
  {
    title: "Earn XP & Level Up",
    description: "Complete workouts to earn XP. Build streaks for bonus XP and unlock achievements!",
    icon: Sparkle,
  },
  {
    title: "Personalize Your Experience",
    description: "Set your fitness level, goals, and preferred workout days in your profile.",
    icon: User,
  },
  {
    title: "Navigate with Ease",
    description: "Use the bottom navigation to access Home, Calendar, Progress, and Profile.",
    icon: NavigationArrow,
  },
];

export const Tutorial = forwardRef<HTMLDivElement, TutorialProps>(({ onComplete }, ref) => {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      onComplete();
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  const step = steps[currentStep];
  const StepIcon = step.icon;

  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col items-center justify-center px-6 animate-fade-in"
    >
      {/* Skip button */}
      <button
        onClick={handleSkip}
        className="absolute top-6 right-6 p-2 rounded-full hover:bg-muted/50 transition-colors"
      >
        <X className="w-5 h-5 text-muted-foreground" />
      </button>

      {/* Content */}
      <div className="max-w-sm w-full text-center space-y-8 animate-scale-in" key={currentStep}>
        {/* Icon */}
        <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
          <StepIcon className="w-12 h-12 text-primary" />
        </div>

        {/* Text */}
        <div className="space-y-3">
          <h2 className="text-2xl font-bold">{step.title}</h2>
          <p className="text-muted-foreground leading-relaxed">{step.description}</p>
        </div>

        {/* Progress dots */}
        <div className="flex justify-center gap-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-colors ${
                i === currentStep ? "bg-primary" : i < currentStep ? "bg-primary/50" : "bg-muted"
              }`}
            />
          ))}
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          {currentStep > 0 && (
            <GlowButton variant="secondary" onClick={() => setCurrentStep((s) => s - 1)} className="flex-1">
              Back
            </GlowButton>
          )}
          <GlowButton onClick={handleNext} className="flex-1">
            {currentStep < steps.length - 1 ? "Next" : "Get Started"}
          </GlowButton>
        </div>
      </div>
    </div>
  );
});

Tutorial.displayName = "Tutorial";
