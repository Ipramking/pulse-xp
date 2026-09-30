import { Component, type ReactNode } from "react";
import { Warning, ArrowClockwise, House } from "@phosphor-icons/react";
import { GlowButton } from "@/components/pulse/GlowButton";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

// Catches render/effect crashes per-route so one broken page (e.g. a browser
// API missing in the native WebView) can't blank the whole app. App.tsx keys
// this by location.pathname so navigating away from a crashed page recovers.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error("Route crashed:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center px-4">
          <div className="max-w-sm w-full text-center space-y-4">
            <Warning className="w-10 h-10 text-destructive mx-auto" weight="fill" />
            <div>
              <h1 className="font-semibold text-lg">This page hit a snag</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Something went wrong loading this screen. Try reloading, or head back home.
              </p>
            </div>
            <div className="flex gap-3 justify-center pt-2">
              <GlowButton variant="secondary" onClick={() => (window.location.href = "/home")}>
                <House className="w-4 h-4 mr-2" />
                Home
              </GlowButton>
              <GlowButton onClick={() => window.location.reload()}>
                <ArrowClockwise className="w-4 h-4 mr-2" />
                Reload
              </GlowButton>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
