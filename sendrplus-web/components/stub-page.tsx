import { type LucideIcon } from "lucide-react";

interface StubPageProps {
  icon: LucideIcon;
  title: string;
  description: string;
  note?: string;
}

/**
 * A deliberately unfinished page for routes that are only stubbed out this milestone
 * (sendrplus-web-MILESTONE.md). Looks intentional rather than broken, without inventing
 * content — pricing figures, docs copy, etc. — that hasn't been decided yet.
 */
export function StubPage({ icon: Icon, title, description, note }: StubPageProps) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-28 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Icon className="h-6 w-6" strokeWidth={2} />
      </div>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {title}
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">{description}</p>
      {note && (
        <p className="mt-8 rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  );
}
