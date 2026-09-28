import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

interface CompletionCheckProps {
  show: boolean;
  size?: number;
  className?: string;
}

export const CompletionCheck = ({ show, size = 100, className }: CompletionCheckProps) => {
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => setAnimate(true), 100);
      return () => clearTimeout(timer);
    } else {
      setAnimate(false);
    }
  }, [show]);

  if (!show) return null;

  return (
    <div className={cn("relative animate-scale-in", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className={cn("animate-glow-bloom")}
      >
        {/* Background circle */}
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="hsl(var(--success))"
          opacity="0.2"
        />
        {/* Outer ring */}
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="hsl(var(--success))"
          strokeWidth="3"
        />
        {/* Checkmark */}
        <path
          d="M30 50 L45 65 L70 35"
          fill="none"
          stroke="hsl(var(--success))"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="100"
          strokeDashoffset={animate ? "0" : "100"}
          className="transition-all duration-600 ease-out"
          style={{
            transitionDelay: "200ms",
          }}
        />
      </svg>
    </div>
  );
};
