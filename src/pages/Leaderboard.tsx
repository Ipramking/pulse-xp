import { BottomNav } from "@/components/pulse/BottomNav";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { PageHeader } from "@/components/pulse/PageHeader";
import { RankingsPanel } from "@/components/pulse/RankingsPanel";
import { Fire } from "@phosphor-icons/react";

const Leaderboard = () => (
  <div className="min-h-screen bg-background pb-24 px-4 pt-8">
    <PageAmbient variant="secondary" />
    <PageHeader
      title="Hunter Rankings"
      subtitle="See how you rank against everyone"
      action={<Fire className="w-5 h-5 text-primary animate-pulse" />}
    />
    <div className="max-w-md mx-auto mt-4">
      <RankingsPanel defaultPeriod="alltime" />
    </div>
    <BottomNav />
  </div>
);

export default Leaderboard;
