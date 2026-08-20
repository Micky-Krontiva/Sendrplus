import { Megaphone } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { ComingSoonCard } from "@/components/coming-soon-card";

export const metadata = { title: "Campaigns" };

export default function CampaignsPage() {
  return (
    <>
      <DashboardPageHeader
        title="Campaigns"
        description="Bulk campaign creation with templates, segmentation, and scheduling."
      />
      <div className="p-4 sm:p-8">
        <ComingSoonCard icon={Megaphone} label="Bulk campaigns" />
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Out of scope for the 2-day milestone (sendrplus-web-MILESTONE.md) — deferred beyond
          this window.
        </p>
      </div>
    </>
  );
}
