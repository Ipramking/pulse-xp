import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GlowButton } from "@/components/pulse/GlowButton";
import { House, Warning } from "@phosphor-icons/react";
import { supabase } from "@/integrations/supabase/client";

const NotFound = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // If the user has no session, send them to /auth immediately —
    // they likely landed here because their session expired on a protected page.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) {
        navigate("/auth", { replace: true });
      }
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="fixed inset-0 pointer-events-none">
        <div
          className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[400px] h-[400px] rounded-full blur-[120px]"
          style={{ background: "radial-gradient(circle, hsl(var(--primary) / 0.06) 0%, transparent 70%)" }}
        />
      </div>

      <div className="text-center space-y-6 animate-fade-in max-w-sm">
        <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center mx-auto border border-border/60">
          <Warning className="w-9 h-9 text-muted-foreground" />
        </div>

        <div className="space-y-2">
          <h1 className="text-6xl font-bold text-primary">404</h1>
          <p className="text-xl font-semibold">Page not found</p>
          <p className="text-sm text-muted-foreground">
            This route doesn't exist. You might have followed a broken link.
          </p>
        </div>

        <Link to="/home">
          <GlowButton className="w-full">
            <House className="w-4 h-4 mr-2" /> Back to Home
          </GlowButton>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
