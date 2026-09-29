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

// Hunter-rank hexagon — the exact same six points as the LevelBadge clip-path,
// so the logo, rank badges, and app icon all read as one mark family.
const HEX_POINTS = "50,2 93,26 93,74 50,98 7,74 7,26";

export const PulseLogo = ({ className, size = "md", animated = false }: PulseLogoProps) => {
  return (
    <div className={cn("relative", sizeMap[size], animated && "pulse-glow", className)}>
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        {/* Hunter-rank hexagon frame */}
        <polygon
          points={HEX_POINTS}
          stroke="url(#pulse-gradient)"
          strokeWidth="4"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Pulse wave */}
        <path
          d="M18 50 L32 50 L40 32 L50 68 L60 32 L68 50 L82 50"
          stroke="url(#pulse-gradient)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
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
