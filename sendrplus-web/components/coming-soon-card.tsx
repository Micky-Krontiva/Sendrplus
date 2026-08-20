import { type LucideIcon } from "lucide-react";

/** Placeholder body for dashboard sections stubbed in Day 1 and wired to live data in Day 2. */
export function ComingSoonCard({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-white py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <Icon className="h-5 w-5" strokeWidth={2} />
      </div>
      <p className="mt-4 text-sm font-medium text-foreground">{label}</p>
      <p className="mt-1 text-sm text-muted-foreground">Wired up to sendrplus-api in Day 2.</p>
    </div>
  );
}
