/**
 * OPEN QUESTION: endpoint paths are guesses, unconfirmed against a spec — see api-client.ts.
 * The dispute endpoint in particular has no backing schema anywhere in sendrplus-api-CLAUDE.md —
 * see the note on `Dispute` in lib/types.ts.
 */

import { apiFetch } from "./api-client";
import type { Dispute, MessageLogEntry } from "./types";

export async function listMessages(): Promise<MessageLogEntry[]> {
  return apiFetch<MessageLogEntry[]>("/v1/messages");
}

export async function flagDispute(messageId: string, reason: string): Promise<Dispute> {
  return apiFetch<Dispute>(`/v1/messages/${messageId}/disputes`, {
    method: "POST",
    body: { reason },
  });
}
