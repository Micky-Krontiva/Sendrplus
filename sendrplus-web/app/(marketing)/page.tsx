import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

const features = [
  {
    title: "One API for SMS",
    description:
      "Send SMS programmatically through a single REST endpoint, backed by MTN's messaging network.",
  },
  {
    title: "Sender ID management",
    description:
      "Submit and track custom sender IDs from your dashboard, with clear pending/approved/rejected status.",
  },
  {
    title: "Prepaid wallet",
    description:
      "Top up with Paystack — mobile money, card, or bank — and pay per SMS sent, from as little as GHS 1.",
  },
  {
    title: "Built for teams",
    description:
      "Business accounts support multiple team members with owner, admin, developer, and billing roles.",
  },
];

export default function MarketingHomePage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,var(--brand-soft),transparent)]"
        />
        <div className="mx-auto max-w-6xl px-6 pb-24 pt-20 text-center sm:pt-28">
          <span className="inline-flex items-center rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-muted-foreground">
            Built for developers in Ghana
          </span>
          <h1 className="mx-auto mt-6 max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Send SMS from your product with one simple API
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            SendrPlus connects your app to MTN&apos;s messaging network — sender IDs, delivery
            tracking, and a prepaid wallet, all from one dashboard.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/signup">
              <Button size="md" className="h-11 px-6">
                Start sending for free
              </Button>
            </Link>
            <Link href="/docs">
              <Button variant="secondary" size="md" className="h-11 px-6">
                Read the docs
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-muted/40">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-20 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <div key={feature.title}>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Check className="h-4.5 w-4.5" strokeWidth={2.5} />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-foreground">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20 text-center">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Ready to send your first message?
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
          Create an account, top up your wallet, and generate an API key in a few minutes.
        </p>
        <Link href="/signup" className="mt-8 inline-block">
          <Button size="md" className="h-11 px-6">
            Get started
          </Button>
        </Link>
      </section>
    </>
  );
}
