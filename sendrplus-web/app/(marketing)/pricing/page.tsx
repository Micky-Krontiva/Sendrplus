import { CreditCard } from "lucide-react";
import { StubPage } from "@/components/stub-page";

export const metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <StubPage
      icon={CreditCard}
      title="Pricing"
      description="Pay-as-you-go SMS pricing, billed from your prepaid wallet. Final rate tiers are being finalized."
      note="Route stub for Day 1 (sendrplus-web-MILESTONE.md) — pricing figures are a product decision, not yet confirmed, so none are shown here."
    />
  );
}
