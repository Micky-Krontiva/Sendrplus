"use client";

import { useState, type FormEvent } from "react";
import { Flag, MessageSquare } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { LoadingState, ErrorState, EmptyState } from "@/components/data-state";
import { DeliveryStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { useApi } from "@/lib/use-api";
import { flagDispute, listMessages } from "@/lib/messages";
import { formatDateTime } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import type { MessageLogEntry } from "@/lib/types";

export default function MessagesPage() {
  const { data: messages, loading, error, refetch } = useApi(listMessages);
  const [disputeTarget, setDisputeTarget] = useState<MessageLogEntry | null>(null);
  const [disputeSubmitted, setDisputeSubmitted] = useState(false);

  return (
    <>
      <DashboardPageHeader
        title="Messages"
        description="Delivery status for every SMS sent through your account."
      />
      <div className="p-4 sm:p-8">
        {loading && <LoadingState label="Loading messages…" />}
        {!loading && error && <ErrorState message={error} onRetry={refetch} />}
        {!loading && !error && messages && messages.length === 0 && (
          <EmptyState
            icon={MessageSquare}
            title="No messages sent yet"
            description="Messages sent through your API keys will show up here with delivery status."
          />
        )}
        {!loading && !error && messages && messages.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">To</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Sent</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {messages.map((message) => (
                  <tr key={message.id}>
                    <td className="px-6 py-4 font-mono text-foreground">{message.to}</td>
                    <td className="px-6 py-4">
                      <DeliveryStatusBadge status={message.status} />
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {formatDateTime(message.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {/* Failed sends auto-refund per sendrplus-web-CLAUDE.md §8, so disputes only make sense for messages that were charged and reportedly went out. */}
                      {(message.status === "sent" || message.status === "delivered") && (
                        <Button variant="ghost" size="sm" onClick={() => setDisputeTarget(message)}>
                          <Flag className="h-4 w-4" strokeWidth={2} />
                          Flag dispute
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <FlagDisputeModal
        message={disputeTarget}
        onClose={() => setDisputeTarget(null)}
        onSubmitted={() => {
          setDisputeTarget(null);
          setDisputeSubmitted(true);
        }}
      />
      <Modal
        open={disputeSubmitted}
        onClose={() => setDisputeSubmitted(false)}
        title="Dispute submitted"
        description="Our support team will review this delivery against MTN's records. We don't resolve disputes automatically — expect a follow-up, not an instant answer."
      >
        <Button className="w-full" onClick={() => setDisputeSubmitted(false)}>
          Got it
        </Button>
      </Modal>
    </>
  );
}

function FlagDisputeModal({
  message,
  onClose,
  onSubmitted,
}: {
  message: MessageLogEntry | null;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!message) return;
    setError(null);
    setSubmitting(true);
    try {
      await flagDispute(message.id, reason);
      setReason("");
      onSubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={message !== null}
      onClose={onClose}
      title="Flag a delivery dispute"
      description="This routes to manual support review — it isn't resolved automatically."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="dispute-reason">What went wrong?</Label>
          <Textarea
            id="dispute-reason"
            rows={4}
            required
            placeholder="e.g. recipient confirms they never received this message"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Submit dispute
          </Button>
        </div>
      </form>
    </Modal>
  );
}
