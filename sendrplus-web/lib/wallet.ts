/** OPEN QUESTION: endpoint paths are guesses, unconfirmed against a spec — see api-client.ts. */

import { apiFetch } from "./api-client";
import type { WalletBalance, WalletTransaction } from "./types";

export async function getWalletBalance(): Promise<WalletBalance> {
  return apiFetch<WalletBalance>("/v1/wallet");
}

export async function listWalletTransactions(): Promise<WalletTransaction[]> {
  return apiFetch<WalletTransaction[]>("/v1/wallet/transactions");
}

interface VerifyTopupResult {
  balance: WalletBalance;
  transaction: WalletTransaction;
}

/** Called after the Paystack popup reports success, so the balance credit is confirmed server-side against Paystack rather than trusted from the client. */
export async function verifyTopup(reference: string): Promise<VerifyTopupResult> {
  return apiFetch<VerifyTopupResult>("/v1/wallet/topups/verify", {
    method: "POST",
    body: { reference },
  });
}
