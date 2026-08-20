"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy, KeyRound, Plus } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { LoadingState, ErrorState, EmptyState } from "@/components/data-state";
import { EnvironmentBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { useApi } from "@/lib/use-api";
import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/api-keys";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import type { ApiKeyEnvironment, CreatedApiKey } from "@/lib/types";

export default function ApiKeysPage() {
  const { data: keys, loading, error, refetch } = useApi(listApiKeys);
  const [createOpen, setCreateOpen] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);

  async function handleRevoke(id: string) {
    setRevokingId(id);
    try {
      await revokeApiKey(id);
      refetch();
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <>
      <DashboardPageHeader
        title="API keys"
        description="List, create, and revoke keys for calling the SendrPlus API."
        action={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Create key
          </Button>
        }
      />
      <div className="p-4 sm:p-8">
        {loading && <LoadingState label="Loading API keys…" />}
        {!loading && error && <ErrorState message={error} onRetry={refetch} />}
        {!loading && !error && keys && keys.length === 0 && (
          <EmptyState
            icon={KeyRound}
            title="No API keys yet"
            description="Create a key to start calling the SendrPlus API from your server."
          />
        )}
        {!loading && !error && keys && keys.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">Label</th>
                  <th className="px-6 py-3 font-medium">Key</th>
                  <th className="px-6 py-3 font-medium">Environment</th>
                  <th className="px-6 py-3 font-medium">Created</th>
                  <th className="px-6 py-3 font-medium">Last used</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td className="px-6 py-4 font-medium text-foreground">{key.label}</td>
                    <td className="px-6 py-4 font-mono text-muted-foreground">{key.keyPrefix}…</td>
                    <td className="px-6 py-4">
                      <EnvironmentBadge environment={key.environment} />
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{formatDate(key.createdAt)}</td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {key.lastUsedAt ? formatDate(key.lastUsedAt) : "Never"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {key.revokedAt ? (
                        <span className="text-xs text-muted-foreground">Revoked</span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={revokingId === key.id}
                          onClick={() => handleRevoke(key.id)}
                        >
                          Revoke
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

      <CreateApiKeyModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(result) => {
          setCreateOpen(false);
          setCreated(result);
          refetch();
        }}
      />
      <RevealSecretModal created={created} onClose={() => setCreated(null)} />
    </>
  );
}

function CreateApiKeyModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (result: CreatedApiKey) => void;
}) {
  const [label, setLabel] = useState("");
  const [environment, setEnvironment] = useState<ApiKeyEnvironment>("sandbox");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await createApiKey({ label, environment });
      setLabel("");
      setEnvironment("sandbox");
      onCreated(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Create API key" description="Give it a label so you can recognize it later.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="key-label">Label</Label>
          <Input
            id="key-label"
            placeholder="e.g. Production backend"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="key-env">Environment</Label>
          <Select
            id="key-env"
            value={environment}
            onChange={(e) => setEnvironment(e.target.value as ApiKeyEnvironment)}
          >
            <option value="sandbox">Sandbox</option>
            <option value="live">Live</option>
          </Select>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Create key
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RevealSecretModal({
  created,
  onClose,
}: {
  created: CreatedApiKey | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!created) return;
    await navigator.clipboard.writeText(created.secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal
      open={created !== null}
      onClose={onClose}
      title="Your new API key"
      description="Copy it now — you won't be able to see it again."
    >
      {created && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-2.5">
            <code className="truncate text-sm text-foreground">{created.secret}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white hover:text-foreground"
              aria-label="Copy key"
            >
              {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <Button className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </Modal>
  );
}
