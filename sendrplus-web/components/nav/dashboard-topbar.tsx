"use client";

import { useRouter } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { isBusinessAccount } from "@/lib/types";

export function DashboardTopbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { account, logout } = useAuth();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.push("/login");
  }

  const displayName = account
    ? isBusinessAccount(account)
      ? account.businessName
      : account.name
    : "";

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-white px-4 sm:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground sm:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="hidden sm:block" />
      <div className="flex items-center gap-2 sm:gap-4">
        {account && (
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-foreground">{displayName}</p>
            <p className="text-xs text-muted-foreground">{account.email}</p>
          </div>
        )}
        <Button variant="ghost" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4" strokeWidth={2} />
          <span className="hidden sm:inline">Log out</span>
        </Button>
      </div>
    </header>
  );
}
