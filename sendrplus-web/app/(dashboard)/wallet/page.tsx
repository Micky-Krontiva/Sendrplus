"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Receipt } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { LoadingState, ErrorState, EmptyState } from "@/components/data-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useApi } from "@/lib/use-api";
import { getWalletBalance, listWalletTransactions, verifyTopup } from "@/lib/wallet";
import { isPaystackConfigured, openPaystackCheckout } from "@/lib/paystack";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";
import type { WalletTransactionType } from "@/lib/types";

const MIN_TOPUP_GHS = 1;
// Unconfirmed threshold — not specified by the backend PRD (low-balance alerts there are a
// backend-triggered webhook, per sendrplus-web-CLAUDE.md §8). This is just a UI cue and can be
// wrong until product/backend gives a real number.
const LOW_BALANCE_THRESHOLD_MINOR = 500;

const transactionTone: Record<WalletTransactionType, "success" | "neutral" | "brand"> = {
  topup: "success",
  charge: "neutral",
  refund: "brand",
};

export default function WalletPage() {
  const balanceQuery = useApi(getWalletBalance);
  const transactionsQuery = useApi(listWalletTransactions);
  const [topupOpen, setTopupOpen] = useState(false);

  const balance = balanceQuery.data;
  const isLow = balance !== null && balance !== undefined && balance.balanceMinor < LOW_BALANCE_THRESHOLD_MINOR;

  return (
    <>
      <DashboardPageHeader
        title="Wallet"
        description="Balance, Paystack top-ups, and transaction history."
        action={
          <Button size="sm" onClick={() => setTopupOpen(true)}>
            Top up
          </Button>
        }
      />
      <div className="space-y-6 p-4 sm:p-8">
        {balanceQuery.loading && <LoadingState label="Loading balance…" />}
        {!balanceQuery.loading && balanceQuery.error && (
          <ErrorState message={balanceQuery.error} onRetry={balanceQuery.refetch} />
        )}
        {!balanceQuery.loading && !balanceQuery.error && balance && (
          <Card>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Current balance</p>
                <p className="mt-1 text-3xl font-semibold text-foreground">
                  {formatMoney(balance.balanceMinor, balance.currency)}
                </p>
              </div>
              {isLow && (
                <div className="flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
                  <AlertTriangle className="h-4 w-4" strokeWidth={2} />
                  Low balance — top up to avoid failed sends
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div>
          <h2 className="mb-3 text-sm font-semibold text-foreground">Transaction history</h2>
          {transactionsQuery.loading && <LoadingState label="Loading transactions…" />}
          {!transactionsQuery.loading && transactionsQuery.error && (
            <ErrorState message={transactionsQuery.error} onRetry={transactionsQuery.refetch} />
          )}
          {!transactionsQuery.loading &&
            !transactionsQuery.error &&
            transactionsQuery.data &&
            transactionsQuery.data.length === 0 && (
              <EmptyState
                icon={Receipt}
                title="No transactions yet"
                description="Top-ups, charges, and refunds will show up here."
              />
            )}
          {!transactionsQuery.loading &&
            !transactionsQuery.error &&
            transactionsQuery.data &&
            transactionsQuery.data.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-border bg-white">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 font-medium">Type</th>
                      <th className="px-6 py-3 font-medium">Amount</th>
                      <th className="px-6 py-3 font-medium">Reference</th>
                      <th className="px-6 py-3 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {transactionsQuery.data.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-6 py-4">
                          <Badge tone={transactionTone[tx.type]}>{tx.type}</Badge>
                        </td>
                        <td className="px-6 py-4 font-medium text-foreground">
                          {formatMoney(tx.amountMinor, balance?.currency ?? "GHS")}
                        </td>
                        <td className="px-6 py-4 font-mono text-muted-foreground">{tx.reference}</td>
                        <td className="px-6 py-4 text-muted-foreground">{formatDateTime(tx.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </div>

      <TopupModal
        open={topupOpen}
        onClose={() => setTopupOpen(false)}
        onComplete={() => {
          setTopupOpen(false);
          balanceQuery.refetch();
          transactionsQuery.refetch();
        }}
      />
    </>
  );
}

function TopupModal({
  open,
  onClose,
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const { account } = useAuth();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const configured = isPaystackConfigured();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed < MIN_TOPUP_GHS) {
      setError(`Minimum top-up is GHS ${MIN_TOPUP_GHS}.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await openPaystackCheckout({
        email: account.email,
        amountMinor: Math.round(parsed * 100),
        onSuccess: async (reference) => {
          try {
            await verifyTopup(reference);
            onComplete();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Payment succeeded but we couldn't confirm it — check your transaction history shortly.");
          } finally {
            setSubmitting(false);
          }
        },
        onCancel: () => setSubmitting(false),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Top up wallet" description={`Minimum top-up is GHS ${MIN_TOPUP_GHS}, via Paystack (mobile money, card, or bank).`}>
      {!configured ? (
        <p className="text-sm text-muted-foreground">
          Paystack isn&apos;t configured for this environment yet — set
          <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY</code>
          to enable top-ups.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="topup-amount">Amount (GHS)</Label>
            <Input
              id="topup-amount"
              type="number"
              min={MIN_TOPUP_GHS}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Pay with Paystack
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
