"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import {
  MessageSquare,
  Wallet,
  Fingerprint,
  Megaphone,
  Users,
  KeyRound,
  Settings,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { isBusinessAccount, type Account } from "@/lib/types";

const navItems = [
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/sender-ids", label: "Sender IDs", icon: Fingerprint },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/team", label: "Team", icon: Users, businessOnly: true },
  { href: "/api-keys", label: "API keys", icon: KeyRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLinks({ account, onNavigate }: { account: Account | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const isBusiness = account ? isBusinessAccount(account) : false;

  return (
    <nav className="flex-1 space-y-1 px-3">
      {navItems
        .filter((item) => !item.businessOnly || isBusiness)
        .map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-soft text-brand"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4.5 w-4.5" strokeWidth={2} />
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}

export function DashboardSidebar({ account }: { account: Account | null }) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-white sm:flex">
      <div className="flex h-16 items-center px-6">
        <Logo />
      </div>
      <NavLinks account={account} />
    </aside>
  );
}

export function MobileSidebar({
  account,
  open,
  onClose,
}: {
  account: Account | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex sm:hidden">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} aria-hidden />
      <div className="relative flex w-64 flex-col bg-white shadow-lg">
        <div className="flex h-16 items-center justify-between px-6">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <NavLinks account={account} onNavigate={onClose} />
      </div>
    </div>,
    document.body
  );
}
