import { ChevronDown, ChevronUp, Dumbbell, GripHorizontal, ListChecks, Maximize2, Minimize2, Play, Sparkles, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { GlassCard } from "./GlassCard";
import { supabase } from "@/integrations/supabase/client";

interface ExerciseInfoProps {
  name: string;
  description?: string;
  instructions?: string;
  benefits?: string;
  gifUrl?: string;
}

const MINI_WIDTH = 176;
const MINI_HEIGHT = 99; // 16:9
const MINI_MARGIN = 12;
const NAV_CLEARANCE = 96; // clears the fixed bottom nav

// ── In-app YouTube tutorial: floats as a small draggable window by default,
// like the mini-players other video/streaming apps use, and can expand to
// full screen. Never navigates away from the app or the native YouTube app.
function FloatingTutorial({ name, videoId, onClose }: { name: string; videoId: string; onClose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [pos, setPos] = useState(() => ({
    x: typeof window !== "undefined" ? window.innerWidth - MINI_WIDTH - MINI_MARGIN : MINI_MARGIN,
    y: typeof window !== "undefined" ? window.innerHeight - MINI_HEIGHT - NAV_CLEARANCE : MINI_MARGIN,
  }));
  const dragState = useRef<{ dragging: boolean; offsetX: number; offsetY: number }>({ dragging: false, offsetX: 0, offsetY: 0 });

  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

  const clamp = (x: number, y: number) => ({
    x: Math.min(Math.max(x, MINI_MARGIN), window.innerWidth - MINI_WIDTH - MINI_MARGIN),
    y: Math.min(Math.max(y, MINI_MARGIN), window.innerHeight - MINI_HEIGHT - MINI_MARGIN),
  });

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragState.current = { dragging: true, offsetX: e.clientX - pos.x, offsetY: e.clientY - pos.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragState.current.dragging) return;
    setPos(clamp(e.clientX - dragState.current.offsetX, e.clientY - dragState.current.offsetY));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    dragState.current.dragging = false;
    (e.target as Element).releasePointerCapture(e.pointerId);
  };

  if (expanded) {
    return (
      <div className="fixed inset-0 z-[70] flex flex-col bg-background animate-fade-in"
        style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border flex-shrink-0">
          <button onClick={() => setExpanded(false)}
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-muted active:scale-95 transition-all">
            <Minimize2 className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{name}</p>
          </div>
          <button onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-muted active:scale-95 transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 bg-black">
          <iframe
            src={embedUrl}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            title={`${name} tutorial`}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed z-[70] rounded-xl overflow-hidden shadow-2xl border border-border bg-black animate-fade-in touch-none select-none"
      style={{ left: pos.x, top: pos.y, width: MINI_WIDTH, height: MINI_HEIGHT }}
    >
      <iframe
        src={embedUrl}
        className="w-full h-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        title={`${name} tutorial`}
      />

      {/* Drag handle strip */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="absolute top-0 left-0 right-0 h-6 flex items-center justify-center bg-gradient-to-b from-black/70 to-transparent cursor-grab active:cursor-grabbing"
      >
        <GripHorizontal className="w-4 h-4 text-white/70" />
      </div>

      {/* Controls */}
      <div className="absolute top-0.5 right-0.5 flex items-center gap-0.5">
        <button
          onClick={() => setExpanded(true)}
          className="w-6 h-6 flex items-center justify-center rounded-md bg-black/60 hover:bg-black/80 text-white active:scale-95 transition-all"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
        <button
          onClick={onClose}
          className="w-6 h-6 flex items-center justify-center rounded-md bg-black/60 hover:bg-black/80 text-white active:scale-95 transition-all"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export const ExerciseInfo = ({ name, description, instructions, benefits, gifUrl: propGifUrl }: ExerciseInfoProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [gifUrl, setGifUrl] = useState<string | null>(propGifUrl || null);
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaChecked, setMediaChecked] = useState(false);

  useEffect(() => { if (propGifUrl) setGifUrl(propGifUrl); }, [propGifUrl]);

  useEffect(() => {
    if (isExpanded && !mediaChecked) fetchMedia();
  }, [isExpanded]);

  const fetchMedia = async () => {
    setLoadingMedia(true);
    try {
      // Try exact match first (Gemini now uses exact names from our list)
      let { data } = await supabase
        .from("exercise_media")
        .select("gif_url, youtube_video_id")
        .ilike("exercise_name", name)
        .maybeSingle();

      // Fallback: substring match
      if (!data) {
        const { data: sub } = await supabase
          .from("exercise_media")
          .select("gif_url, youtube_video_id")
          .ilike("exercise_name", `%${name}%`)
          .limit(1)
          .maybeSingle();
        data = sub;
      }

      if (data) {
        if (data.gif_url) setGifUrl(data.gif_url);
        if (data.youtube_video_id) setYoutubeVideoId(data.youtube_video_id);
      }
    } catch { /* non-critical */ }
    finally {
      setLoadingMedia(false);
      setMediaChecked(true);
    }
  };

  if (!description && !instructions && !benefits) return null;

  return (
    <>
      <GlassCard className="mt-4">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between text-left"
        >
          <span className="text-sm font-medium text-foreground">How to do {name}</span>
          {isExpanded
            ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
            : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>

        {isExpanded && (
          <div className="mt-4 space-y-4 animate-fade-in">

            {/* ── GIF (auto-plays, loops) ── */}
            {loadingMedia ? (
              <div className="w-full h-40 bg-muted/20 rounded-xl animate-pulse flex items-center justify-center">
                <span className="text-xs text-muted-foreground">Loading…</span>
              </div>
            ) : gifUrl ? (
              <div className="relative w-full rounded-xl overflow-hidden bg-muted/10">
                <img
                  src={gifUrl}
                  alt={`${name} demonstration`}
                  className="w-full h-auto max-h-56 object-contain mx-auto"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
                {/* Watch Full Tutorial button overlaid at bottom of GIF */}
                {youtubeVideoId && (
                  <button
                    onClick={() => setShowVideo(true)}
                    className="absolute bottom-2 right-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white text-xs font-medium transition-all active:scale-95"
                  >
                    <Play className="w-3 h-3 fill-white" /> Watch Tutorial
                  </button>
                )}
              </div>
            ) : youtubeVideoId ? (
              /* No GIF but we have a video — show a prominent play button */
              <button
                onClick={() => setShowVideo(true)}
                className="flex items-center gap-3 w-full rounded-xl bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 active:scale-[0.98] transition-all p-3"
              >
                <div className="w-10 h-10 rounded-lg bg-red-500 flex items-center justify-center flex-shrink-0">
                  <Play className="w-5 h-5 text-white fill-white" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-medium">Watch Tutorial</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Stays in the app · progress saved</p>
                </div>
              </button>
            ) : null}

            {/* ── Description ── */}
            {description && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Dumbbell className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">What is it?</p>
                  <p className="text-sm text-foreground">{description}</p>
                </div>
              </div>
            )}

            {/* ── Instructions ── */}
            {instructions && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
                  <ListChecks className="w-4 h-4 text-accent" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-muted-foreground mb-1">How to do it</p>
                  {instructions.includes("\n") ? (
                    <ol className="space-y-1.5">
                      {instructions.split("\n").filter(Boolean).map((step, i) => (
                        <li key={i} className="text-sm text-foreground flex gap-2">
                          <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center mt-0.5">
                            {i + 1}
                          </span>
                          <span>{step.replace(/^\d+\.\s*/, "")}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-foreground">{instructions}</p>
                  )}
                </div>
              </div>
            )}

            {/* ── Benefits ── */}
            {benefits && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-green-500" />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Benefits</p>
                  <p className="text-sm text-foreground">{benefits}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </GlassCard>

      {/* In-app video overlay */}
      {showVideo && youtubeVideoId && (
        <FloatingTutorial
          name={name}
          videoId={youtubeVideoId}
          onClose={() => setShowVideo(false)}
        />
      )}
    </>
  );
};
