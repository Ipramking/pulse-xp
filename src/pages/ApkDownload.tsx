import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { APP_VERSION, WHATS_NEW } from "@/lib/version";
import { isNative } from "@/services/nativePush";
import { DownloadSimple, AndroidLogo, Warning, ShieldCheck } from "@phosphor-icons/react";

const APK_PATH = "/downloads/pulse-xp.apk";
// Inside the installed app the page is served from the WebView's own origin, where
// the APK doesn't exist. An absolute URL is handed to the system browser, which
// downloads it and offers to install.
const APK_ABSOLUTE = "https://pulse-xp.vercel.app/downloads/pulse-xp.apk";
const APK_SIZE = "~11.8 MB";

const ApkDownload = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background px-4 py-8 flex flex-col">
      <div className="flex-1 flex flex-col items-center max-w-md mx-auto w-full">
        <div className="mb-6 mt-4 animate-fade-in">
          <PulseLogo size="lg" />
        </div>

        <div className="w-full space-y-4 animate-slide-up">
          <GlassCard className="text-center" glow>
            <div className="py-2">
              <AndroidLogo className="w-12 h-12 text-primary mx-auto mb-4" weight="fill" />
              <h1 className="text-xl font-bold mb-1">PULSE for Android</h1>
              <p className="text-sm text-muted-foreground mb-1">
                v{APP_VERSION} · {APK_SIZE} · direct APK
              </p>
              <p className="text-sm text-muted-foreground mb-6">
                Not on the Play Store yet — install it directly.
              </p>
              <a
                href={isNative() ? APK_ABSOLUTE : APK_PATH}
                {...(isNative() ? { target: "_blank", rel: "noopener noreferrer" } : { download: true })}
              >
                <GlowButton className="w-full">
                  <DownloadSimple className="w-4 h-4 mr-2" />
                  Download APK
                </GlowButton>
              </a>
            </div>
          </GlassCard>

          <GlassCard>
            <div className="flex items-center gap-2 mb-3">
              <Warning className="w-4 h-4 text-secondary flex-shrink-0" />
              <h3 className="font-medium text-sm">Before you install</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Since this isn't from the Play Store, Android will warn you about
              installing from an unknown source the first time. That's expected —
              tap <span className="text-foreground font-medium">Install anyway</span> (or
              allow it for your browser when prompted) to continue.
            </p>
          </GlassCard>

          <GlassCard>
            <h3 className="font-medium mb-4 text-sm">What's in this version</h3>
            <ul className="space-y-2.5">
              {WHATS_NEW.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </GlassCard>

          <GlowButton variant="secondary" onClick={() => navigate("/")} className="w-full">
            {isNative() ? "Back to the app" : "Continue in Browser Instead"}
          </GlowButton>
        </div>
      </div>
    </div>
  );
};

export default ApkDownload;
