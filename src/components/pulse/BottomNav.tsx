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
      <div className="glass-card flex items-center justify-around py-3 px-4 max-w-md mx-auto">
        {navItems.map(({ icon: Icon, label, path }) => {
          const isActive = location.pathname === path;
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                "flex flex-col items-center gap-1 p-2 rounded-xl transition-all duration-300",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <div className={cn("relative", isActive && "animate-scale-in")}>
                <Icon className="w-6 h-6" weight={isActive ? "fill" : "duotone"} />
                {isActive && (
                  <div className="absolute inset-0 bg-primary/30 blur-lg -z-10" />
                )}
              </div>
              <span className="text-xs font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
});

BottomNav.displayName = "BottomNav";
