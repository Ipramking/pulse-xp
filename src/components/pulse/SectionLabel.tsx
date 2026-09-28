import { cn } from "@/lib/utils";

interface SectionLabelProps {
  children: React.ReactNode;
  className?: string;
}

export const SectionLabel = ({ children, className }: SectionLabelProps) => (
  <h2 className={cn(
    "text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-2",
    className
  )}>
    {children}
  </h2>
);
