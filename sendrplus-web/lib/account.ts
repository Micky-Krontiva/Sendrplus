/** OPEN QUESTION: endpoint path is a guess, unconfirmed against a spec — see api-client.ts. */

import { apiFetch } from "./api-client";
import type { Account } from "./types";

export interface UpdateAccountInput {
  name?: string;
  businessName?: string;
  billingContactEmail?: string;
}

export async function updateAccount(input: UpdateAccountInput): Promise<Account> {
  return apiFetch<Account>("/v1/accounts/me", { method: "PATCH", body: input });
}
