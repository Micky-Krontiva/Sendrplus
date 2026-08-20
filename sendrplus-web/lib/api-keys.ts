/** OPEN QUESTION: endpoint paths are guesses, unconfirmed against a spec — see api-client.ts. */

import { apiFetch } from "./api-client";
import type { ApiKey, ApiKeyEnvironment, CreatedApiKey } from "./types";

export async function listApiKeys(): Promise<ApiKey[]> {
  return apiFetch<ApiKey[]>("/v1/api-keys");
}

export interface CreateApiKeyInput {
  label: string;
  environment: ApiKeyEnvironment;
}

export async function createApiKey(input: CreateApiKeyInput): Promise<CreatedApiKey> {
  return apiFetch<CreatedApiKey>("/v1/api-keys", { method: "POST", body: input });
}

export async function revokeApiKey(id: string): Promise<void> {
  await apiFetch<void>(`/v1/api-keys/${id}/revoke`, { method: "POST" });
}
