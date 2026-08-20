"use client";

import { useState, type FormEvent } from "react";
import { Fingerprint, Plus } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { LoadingState, ErrorState, EmptyState } from "@/components/data-state";
import { ReviewStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useApi } from "@/lib/use-api";
import { listSenderIds, submitSenderId } from "@/lib/sender-ids";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/lib/api-client";

export default function SenderIdsPage() {
  const { data: senderIds, loading, error, refetch } = useApi(listSenderIds);
  const [submitOpen, setSubmitOpen] = useState(false);

  return (
    <>
      <DashboardPageHeader
        title="Sender IDs"
        description="Submit a sender ID and track its manual review status."
        action={
          <Button size="sm" onClick={() => setSubmitOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Submit sender ID
          </Button>
        }
      />
      <div className="p-4 sm:p-8">
        <p className="mb-6 text-sm text-muted-foreground">
          Sender IDs are reviewed manually by the SendrPlus team before they can be used to send
          messages. There&apos;s no fixed turnaround time — check back here for status updates.
        </p>

        {loading && <LoadingState label="Loading sender IDs…" />}
        {!loading && error && <ErrorState message={error} onRetry={refetch} />}
        {!loading && !error && senderIds && senderIds.length === 0 && (
          <EmptyState
            icon={Fingerprint}
            title="No sender IDs submitted yet"
            description="Submit one to start sending SMS under your own brand name."
          />
        )}
        {!loading && !error && senderIds && senderIds.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">Sender ID</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Submitted</th>
                  <th className="px-6 py-3 font-medium">Reviewed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {senderIds.map((senderId) => (
                  <tr key={senderId.id}>
                    <td className="px-6 py-4 font-medium text-foreground">{senderId.value}</td>
                    <td className="px-6 py-4">
                      <ReviewStatusBadge status={senderId.status} />
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {formatDate(senderId.submittedAt)}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {senderId.reviewedAt ? formatDate(senderId.reviewedAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SubmitSenderIdModal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        onSubmitted={() => {
          setSubmitOpen(false);
          refetch();
        }}
      />
    </>
  );
}

function SubmitSenderIdModal({
  open,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await submitSenderId(value);
      setValue("");
      onSubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submit a sender ID"
      description="Up to 11 alphanumeric characters — this is the name recipients see instead of a phone number."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="sender-id-value">Sender ID</Label>
          <Input
            id="sender-id-value"
            placeholder="e.g. KRONTIVA"
            required
            maxLength={11}
            value={value}
            onChange={(e) => setValue(e.target.value.toUpperCase())}
          />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Submit for review
          </Button>
        </div>
      </form>
    </Modal>
  );
}
