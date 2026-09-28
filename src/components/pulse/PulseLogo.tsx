import { cn } from "@/lib/utils";

interface PulseLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  animated?: boolean;
}

const sizeMap = {
  sm: "w-8 h-8",
  md: "w-12 h-12",
  lg: "w-20 h-20",
  xl: "w-32 h-32",
};

export const PulseLogo = ({ className, size = "md", animated = false }: PulseLogoProps) => {
  return (
    <div className={cn("relative", sizeMap[size], animated && "pulse-glow", className)}>
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        {/* Outer ring */}
        <circle
          cx="50"
          cy="50"
          r="45"
          stroke="url(#pulse-gradient)"
          strokeWidth="2"
          fill="none"
          opacity="0.6"
        />
        {/* Inner ring */}
        <circle
          cx="50"
          cy="50"
          r="35"
          stroke="url(#pulse-gradient)"
          strokeWidth="3"
          fill="none"
        />
        {/* Pulse wave */}
        <path
          d="M25 50 L35 50 L40 35 L50 65 L60 35 L65 50 L75 50"
          stroke="url(#pulse-gradient)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Center dot */}
        <circle
          cx="50"
          cy="50"
          r="4"
          fill="hsl(var(--primary))"
        />
        <defs>
          <linearGradient id="pulse-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(var(--primary))" />
            <stop offset="100%" stopColor="hsl(var(--accent))" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};
