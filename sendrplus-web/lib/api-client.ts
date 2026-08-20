/**
 * Typed HTTP client for sendrplus-api (sendrplus-web-CLAUDE.md §3–4).
 *
 * OPEN QUESTION (per sendrplus-web-MILESTONE.md Day 1): no OpenAPI spec was available from
 * sendrplus-api at scaffold time. Request/response shapes below are hand-typed against
 * lib/types.ts as a best guess and MUST be reconciled with the real API once a spec (or
 * working endpoint) is available — flag this to the backend team rather than trusting these
 * shapes blindly. If sendrplus-api later publishes an OpenAPI spec, prefer generating this
 * file's types from it over maintaining them by hand.
 *
 * Having since read sendrplus-api-CLAUDE.md (the backend PRD) in full: it defines the domain
 * model (accounts, wallet, sender IDs, KYC, api_keys — see lib/types.ts for the reconciled
 * shapes) but says nothing at all about how a human authenticates into this dashboard — no
 * login/session/JWT endpoint is described anywhere. The only auth concept in that doc is
 * `api_keys` for programmatic, server-to-server access, which is a different thing entirely.
 * So `/v1/auth/login`, `/v1/auth/signup`, and `/v1/accounts/me` below are still 100% guesses,
 * if anything less confidently now than before — confirm the actual dashboard auth mechanism
 * with the backend team before relying on these paths.
 *
 * Error handling convention assumed here (unconfirmed): sendrplus-api returns JSON error
 * bodies shaped like `{ "error": { "code": string, "message": string } }` on non-2xx
 * responses. Adjust `parseErrorBody` if the real API differs.
 *
 * With `NEXT_PUBLIC_MOCK_API=true`, every call here is rerouted to lib/mock-api.ts instead of a
 * real network request — see that file. Purely a local dev convenience for exploring the app
 * without sendrplus-api; has no effect when the flag is unset.
 */

import { clearToken, getToken } from "./session";
import { handleMockRequest, isMockEnabled } from "./mock-api";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL && typeof window !== "undefined") {
  // Fail loudly in the browser rather than silently calling a relative URL.
  console.error(
    "NEXT_PUBLIC_API_URL is not set. Copy .env.example to .env.local and point it at your sendrplus-api instance."
  );
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  auth?: boolean; // attach the bearer token; defaults to true
  signal?: AbortSignal;
}

async function parseErrorBody(res: Response): Promise<{ message: string; code?: string }> {
  try {
    const data = await res.json();
    if (data?.error?.message) {
      return { message: data.error.message, code: data.error.code };
    }
    if (typeof data?.message === "string") {
      return { message: data.message };
    }
  } catch {
    // response wasn't JSON — fall through to the generic message below
  }
  return { message: `Request failed with status ${res.status}` };
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, signal } = options;

  if (isMockEnabled()) {
    return handleMockRequest(method, path, body) as Promise<T>;
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL ?? ""}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
    // Bearer-token auth, not cookies — no `credentials: 'include'` needed. The API only needs
    // to allow this origin via Access-Control-Allow-Origin (and expose the Authorization header
    // via Access-Control-Allow-Headers) for browser calls to succeed.
  });

  if (res.status === 401 && auth) {
    clearToken();
  }

  if (!res.ok) {
    const { message, code } = await parseErrorBody(res);
    throw new ApiError(res.status, message, code);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}
