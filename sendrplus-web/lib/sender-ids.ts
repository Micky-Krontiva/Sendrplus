/** OPEN QUESTION: endpoint paths are guesses, unconfirmed against a spec — see api-client.ts. */

import { apiFetch } from "./api-client";
import type { SenderId } from "./types";

export async function listSenderIds(): Promise<SenderId[]> {
  return apiFetch<SenderId[]>("/v1/sender-ids");
}

export async function submitSenderId(value: string): Promise<SenderId> {
  return apiFetch<SenderId>("/v1/sender-ids", { method: "POST", body: { value } });
}
