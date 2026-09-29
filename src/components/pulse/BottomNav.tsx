import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { House, ChartBar, User, Users, ForkKnife } from "@phosphor-icons/react";
import { Link, useLocation } from "react-router-dom";

const navItems = [
  { icon: House, label: "Home", path: "/home" },
  { icon: ChartBar, label: "Progress", path: "/progress" },
  { icon: ForkKnife, label: "Diet", path: "/diet" },
  { icon: Users, label: "Social", path: "/social" },
  { icon: User, label: "Profile", path: "/profile" },
];

export const BottomNav = forwardRef<HTMLElement, object>((_, ref) => {
  const location = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 px-4 pb-4 safe-area-inset-bottom">
      <div className="flex items-center justify-around py-2 px-2 max-w-md mx-auto rounded-full bg-background/55 backdrop-blur-xl border border-border/60 shadow-lg shadow-black/[0.06]">
        {navItems.map(({ icon: Icon, label, path }) => {
          const isActive = location.pathname === path;
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                "flex flex-col items-center gap-0.5 px-3 py-2 rounded-full transition-all duration-300",
                isActive ? "bg-primary/10" : ""
              )}
            >
              <div className={cn("relative", isActive && "animate-scale-in")}>
                <Icon
                  className={cn("w-5 h-5", isActive ? "text-primary" : "text-muted-foreground")}
                  weight={isActive ? "fill" : "duotone"}
                />
              </div>
              <span className={cn("text-[10px] font-medium", isActive ? "text-primary font-semibold" : "text-muted-foreground")}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
});

BottomNav.displayName = "BottomNav";
