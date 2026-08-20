/**
 * Auth actions against sendrplus-api.
 *
 * OPEN QUESTION: exact endpoint paths/payloads below (`/v1/auth/login`, `/v1/auth/signup`,
 * `/v1/accounts/me`) are assumed, not confirmed against a spec — see the note in api-client.ts.
 * Update these as soon as the real contract is known.
 */

import { apiFetch } from "./api-client";
import { clearToken, setToken } from "./session";
import type { Account, AccountType } from "./types";

interface AuthResponse {
  token: string;
  account: Account;
}

export interface LoginInput {
  email: string;
  password: string;
}

export async function login(input: LoginInput): Promise<Account> {
  const { token, account } = await apiFetch<AuthResponse>("/v1/auth/login", {
    method: "POST",
    body: input,
    auth: false,
  });
  setToken(token);
  return account;
}

export interface SignupInput {
  accountType: AccountType;
  name: string;
  email: string;
  password: string;
  businessName?: string; // required when accountType === "business"
}

export async function signup(input: SignupInput): Promise<Account> {
  const { token, account } = await apiFetch<AuthResponse>("/v1/auth/signup", {
    method: "POST",
    body: input,
    auth: false,
  });
  setToken(token);
  return account;
}

export function logout(): void {
  clearToken();
}

export async function fetchCurrentAccount(): Promise<Account> {
  return apiFetch<Account>("/v1/accounts/me");
}
