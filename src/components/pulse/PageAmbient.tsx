import { cn } from "@/lib/utils";

interface PageAmbientProps {
  variant?: "primary" | "secondary" | "success" | "warm";
  className?: string;
}

const variants = {
  primary: "radial-gradient(ellipse 70% 50% at 20% -10%, hsl(187 100% 44% / 0.08) 0%, transparent 65%), radial-gradient(ellipse 50% 40% at 80% 110%, hsl(187 100% 44% / 0.04) 0%, transparent 65%)",
  secondary: "radial-gradient(ellipse 70% 50% at 80% -10%, hsl(22 100% 58% / 0.08) 0%, transparent 65%), radial-gradient(ellipse 50% 40% at 20% 110%, hsl(22 100% 58% / 0.04) 0%, transparent 65%)",
  success: "radial-gradient(ellipse 70% 50% at 50% -10%, hsl(152 80% 45% / 0.08) 0%, transparent 65%), radial-gradient(ellipse 50% 40% at 50% 110%, hsl(152 80% 45% / 0.04) 0%, transparent 65%)",
  warm: "radial-gradient(ellipse 60% 50% at 20% -10%, hsl(187 100% 44% / 0.06) 0%, transparent 60%), radial-gradient(ellipse 50% 40% at 80% 110%, hsl(22 100% 58% / 0.06) 0%, transparent 60%)",
};

export const PageAmbient = ({ variant = "primary", className }: PageAmbientProps) => (
  <div
    aria-hidden="true"
    className={cn("fixed inset-0 pointer-events-none z-0", className)}
    style={{ background: variants[variant] }}
  />
);
