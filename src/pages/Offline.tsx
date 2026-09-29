import { WifiSlash, ArrowsClockwise } from "@phosphor-icons/react";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PulseLogo } from "@/components/pulse/PulseLogo";

const Offline = () => {
    const handleRetry = () => {
        window.location.reload();
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
            <div className="fixed inset-0 bg-gradient-to-b from-primary/5 via-transparent to-accent/5 pointer-events-none" />

            <div className="mb-8 animate-fade-in opacity-50 grayscale">
                <PulseLogo size="lg" />
            </div>

            <div className="text-center max-w-sm space-y-6 animate-slide-up">
                <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-destructive/20 shadow-[0_0_30px_rgba(239,68,68,0.1)]">
                    <WifiSlash className="w-10 h-10 text-destructive" />
                </div>

                <h1 className="text-3xl font-bold tracking-tight">You're Offline</h1>
                <p className="text-muted-foreground">
                    Pulse needs an internet connection to sync your workouts and keep you updated.
                    Please check your connection and try again.
                </p>

                <GlowButton onClick={handleRetry} className="w-full py-6 text-lg">
                    <ArrowsClockwise className="w-5 h-5 mr-2" />
                    Retry Connection
                </GlowButton>

                <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">
                    Resting while you wait...
                </p>
            </div>
        </div>
    );
};

export default Offline;
