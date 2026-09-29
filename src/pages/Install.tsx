import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { DownloadSimple, DeviceMobile, Check, Share, DotsThreeVertical } from "@phosphor-icons/react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const Install = () => {
  const navigate = useNavigate();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }

    // Detect iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent);
    setIsIOS(isIOSDevice);

    // Listen for install prompt
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto w-full">
        {/* Logo */}
        <div className="mb-8 animate-fade-in">
          <PulseLogo size="lg" />
        </div>

        {isInstalled ? (
          <GlassCard className="w-full text-center animate-slide-up" glow>
            <div className="py-6">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-green-500" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Already Installed!</h2>
              <p className="text-muted-foreground mb-6">
                PULSE is installed on your device. Open it from your home screen.
              </p>
              <GlowButton onClick={() => navigate("/home")} className="w-full">
                Open PULSE
              </GlowButton>
            </div>
          </GlassCard>
        ) : isIOS ? (
          <div className="w-full space-y-4 animate-slide-up">
            <GlassCard className="text-center">
              <DeviceMobile className="w-12 h-12 text-primary mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Install on iPhone</h2>
              <p className="text-muted-foreground mb-6">
                Add PULSE to your home screen for the best experience.
              </p>
            </GlassCard>

            <GlassCard>
              <h3 className="font-medium mb-4">How to install:</h3>
              <ol className="space-y-4 text-sm">
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-primary">1</span>
                  </div>
                  <div>
                    <p>Tap the <Share className="w-4 h-4 inline text-primary" /> Share button in Safari</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-primary">2</span>
                  </div>
                  <div>
                    <p>Scroll down and tap "Add to Home Screen"</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-primary">3</span>
                  </div>
                  <div>
                    <p>Tap "Add" to confirm</p>
                  </div>
                </li>
              </ol>
            </GlassCard>

            <GlowButton variant="secondary" onClick={() => navigate("/")} className="w-full">
              Continue in Browser
            </GlowButton>
          </div>
        ) : deferredPrompt ? (
          <GlassCard className="w-full text-center animate-slide-up" glow>
            <div className="py-6">
              <DownloadSimple className="w-12 h-12 text-primary mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Install PULSE</h2>
              <p className="text-muted-foreground mb-6">
                Add PULSE to your home screen for quick access and offline support.
              </p>
              <div className="space-y-3">
                <GlowButton onClick={handleInstall} className="w-full">
                  <DownloadSimple className="w-4 h-4 mr-2" />
                  Install App
                </GlowButton>
                <GlowButton variant="secondary" onClick={() => navigate("/")} className="w-full">
                  Continue in Browser
                </GlowButton>
              </div>
            </div>
          </GlassCard>
        ) : (
          <div className="w-full space-y-4 animate-slide-up">
            <GlassCard className="text-center">
              <DeviceMobile className="w-12 h-12 text-primary mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Install PULSE</h2>
              <p className="text-muted-foreground mb-6">
                Add PULSE to your home screen for the best experience.
              </p>
            </GlassCard>

            <GlassCard>
              <h3 className="font-medium mb-4">How to install:</h3>
              <ol className="space-y-4 text-sm">
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-primary">1</span>
                  </div>
                  <div>
                    <p>Tap the <DotsThreeVertical className="w-4 h-4 inline text-primary" /> menu in your browser</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-primary">2</span>
                  </div>
                  <div>
                    <p>Select "Install app" or "Add to Home Screen"</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-primary">3</span>
                  </div>
                  <div>
                    <p>Confirm the installation</p>
                  </div>
                </li>
              </ol>
            </GlassCard>

            <GlowButton variant="secondary" onClick={() => navigate("/")} className="w-full">
              Continue in Browser
            </GlowButton>
          </div>
        )}
      </div>
    </div>
  );
};

export default Install;