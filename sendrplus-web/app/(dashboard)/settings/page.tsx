"use client";

import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import { updateAccount } from "@/lib/account";
import { isBusinessAccount } from "@/lib/types";
import { ApiError } from "@/lib/api-client";

export default function SettingsPage() {
  const { account, refresh } = useAuth();
  const [name, setName] = useState(account?.name ?? "");
  const [businessName, setBusinessName] = useState(
    account && isBusinessAccount(account) ? account.businessName : ""
  );
  const [billingContactEmail, setBillingContactEmail] = useState(
    account && isBusinessAccount(account) ? account.billingContactEmail : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!account) return null;
  const isBusiness = isBusinessAccount(account);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSubmitting(true);
    try {
      await updateAccount({
        name,
        ...(isBusiness ? { businessName, billingContactEmail } : {}),
      });
      await refresh();
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DashboardPageHeader title="Settings" description="Basic account settings." />
      <div className="p-4 sm:p-8">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>{isBusiness ? "Business details" : "Your details"}</CardTitle>
            <CardDescription>
              {isBusiness
                ? "Visible to your team and used for billing correspondence."
                : "Used across your SendrPlus account."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="settings-email">Email</Label>
                <Input id="settings-email" value={account.email} disabled />
              </div>
              <div>
                <Label htmlFor="settings-name">{isBusiness ? "Your name" : "Full name"}</Label>
                <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              {isBusiness && (
                <>
                  <div>
                    <Label htmlFor="settings-business-name">Business name</Label>
                    <Input
                      id="settings-business-name"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="settings-registration">Registration number</Label>
                    <Input id="settings-registration" value={account.registrationNumber} disabled />
                  </div>
                  <div>
                    <Label htmlFor="settings-billing-email">Billing contact email</Label>
                    <Input
                      id="settings-billing-email"
                      type="email"
                      value={billingContactEmail}
                      onChange={(e) => setBillingContactEmail(e.target.value)}
                    />
                  </div>
                </>
              )}
              {error && <p className="text-sm text-danger">{error}</p>}
              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" loading={submitting}>
                  Save changes
                </Button>
                {saved && (
                  <span className="flex items-center gap-1.5 text-sm text-success">
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    Saved
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
