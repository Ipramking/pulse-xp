import { WifiSlash, ArrowsClockwise } from "@phosphor-icons/react";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

export const OfflineIndicator = () => {
  const { isOnline } = useNetworkStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-fade-in">
      <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-destructive/90 text-destructive-foreground shadow-lg">
        <WifiSlash className="w-4 h-4" />
        <span className="text-sm font-medium">You're offline</span>
      </div>
    </div>
  );
};

export const SyncingIndicator = ({ syncing }: { syncing: boolean }) => {
  if (!syncing) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-fade-in">
      <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/90 text-primary-foreground shadow-lg">
        <ArrowsClockwise className="w-4 h-4 animate-spin" />
        <span className="text-sm font-medium">Syncing...</span>
      </div>
    </div>
  );
};
