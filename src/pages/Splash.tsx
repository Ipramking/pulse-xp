import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const Splash = () => {
  const navigate = useNavigate();
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 100);
    const t2 = setTimeout(() => setPhase(2), 600);
    const t3 = setTimeout(() => setPhase(3), 1100);

    // After the animation plays, check if the user already has a valid session.
    // Authenticated users skip the login screen entirely and go straight to /home.
    const nav = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession();
      navigate(session?.user ? "/home" : "/auth", { replace: true });
    }, 2800);

    return () => [t1, t2, t3, nav].forEach(clearTimeout);
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background overflow-hidden relative">
      {/* Ambient background orbs */}
      <div className="fixed inset-0 pointer-events-none">
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full blur-[120px] transition-opacity duration-1000"
          style={{
            background: "radial-gradient(circle, hsl(var(--primary) / 0.15) 0%, transparent 70%)",
            opacity: phase >= 1 ? 1 : 0,
          }}
        />
        <div
          className="absolute bottom-1/4 right-1/4 w-[300px] h-[300px] rounded-full blur-[100px] transition-opacity duration-1000 delay-300"
          style={{
            background: "radial-gradient(circle, hsl(var(--secondary) / 0.1) 0%, transparent 70%)",
            opacity: phase >= 2 ? 1 : 0,
          }}
        />
      </div>

      {/* Logo mark */}
      <div
        className="transition-all duration-700 ease-out"
        style={{
          opacity: phase >= 1 ? 1 : 0,
          transform: phase >= 1 ? "scale(1) translateY(0)" : "scale(0.8) translateY(16px)",
        }}
      >
        {/* Heartbeat / pulse icon */}
        <div className="relative w-20 h-20 mx-auto mb-8">
          <div className="absolute inset-0 rounded-2xl bg-primary/10 border border-primary/20" />
          <div
            className="absolute inset-0 rounded-2xl border border-primary/30 pulse-glow"
            style={{ animationDelay: "0.3s" }}
          />
          <svg
            className="absolute inset-0 w-full h-full p-4"
            viewBox="0 0 48 48"
            fill="none"
            stroke="hsl(187 100% 44%)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="2,24 10,24 14,10 20,38 26,20 30,28 34,24 46,24" />
          </svg>
        </div>
      </div>

      {/* App name */}
      <h1
        className="text-5xl tracking-tight transition-all duration-700"
        style={{
          fontFamily: "'Sora', sans-serif",
          fontWeight: 800,
          background: "linear-gradient(135deg, hsl(187 100% 60%) 0%, hsl(187 100% 44%) 50%, hsl(187 80% 65%) 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
          opacity: phase >= 2 ? 1 : 0,
          transform: phase >= 2 ? "translateY(0)" : "translateY(12px)",
        }}
      >
        PULSE
      </h1>

      {/* Tagline */}
      <p
        className="mt-3 text-sm tracking-[0.2em] uppercase transition-all duration-700"
        style={{
          color: "hsl(215 15% 52%)",
          opacity: phase >= 3 ? 1 : 0,
          transform: phase >= 3 ? "translateY(0)" : "translateY(8px)",
        }}
      >
        Train · Track · Level Up
      </p>

      {/* Loading dots */}
      <div
        className="absolute bottom-16 flex gap-1.5 transition-opacity duration-500"
        style={{ opacity: phase >= 3 ? 1 : 0 }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-primary/60"
            style={{ animation: `ai-pulse 1.2s ease-in-out ${i * 0.2}s infinite` }}
          />
        ))}
      </div>
    </div>
  );
};

export default Splash;
