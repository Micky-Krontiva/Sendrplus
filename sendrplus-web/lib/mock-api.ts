/**
 * Local-only fixture backend, so this app can be explored end-to-end with `npm run dev` and no
 * `sendrplus-api` at all — enable with `NEXT_PUBLIC_MOCK_API=true` (see .env.local/.env.example).
 * This is a dev convenience, not a testing framework: state lives in memory and resets on reload.
 * It plugs in at `apiFetch` (lib/api-client.ts) only — every other file is unaware it exists, so
 * flipping the flag off changes nothing about how the rest of the app talks to the real API.
 */

import type {
  Account,
  ApiKey,
  ApiKeyEnvironment,
  Dispute,
  MessageLogEntry,
  SenderId,
  TeamMember,
  TeamRole,
  WalletBalance,
  WalletTransaction,
} from "./types";

export function isMockEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MOCK_API === "true";
}

function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function id(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

let account: Account = {
  id: "acc_demo",
  type: "business",
  email: "demo@sendrplus.dev",
  name: "Demo User",
  status: "active",
  businessName: "Krontiva Africa",
  registrationNumber: "BN-2024-00123",
  billingContactEmail: "billing@krontiva.africa",
  role: "owner",
  createdAt: "2026-01-15T00:00:00.000Z",
};

let apiKeys: ApiKey[] = [
  {
    id: "key_1",
    label: "Production backend",
    keyPrefix: "sk_live_ab12",
    environment: "live",
    createdAt: "2026-02-01T00:00:00.000Z",
    lastUsedAt: "2026-08-15T00:00:00.000Z",
    revokedAt: null,
  },
  {
    id: "key_2",
    label: "Old test key",
    keyPrefix: "sk_test_zz99",
    environment: "sandbox",
    createdAt: "2026-01-20T00:00:00.000Z",
    lastUsedAt: null,
    revokedAt: "2026-03-01T00:00:00.000Z",
  },
];

let senderIds: SenderId[] = [
  { id: "sid_1", value: "KRONTIVA", status: "approved", submittedAt: "2026-01-16T00:00:00.000Z", reviewedAt: "2026-01-18T00:00:00.000Z" },
  { id: "sid_2", value: "SENDRPLUS", status: "pending", submittedAt: "2026-08-10T00:00:00.000Z", reviewedAt: null },
  { id: "sid_3", value: "OLDBRAND", status: "rejected", submittedAt: "2025-12-01T00:00:00.000Z", reviewedAt: "2025-12-03T00:00:00.000Z" },
];

const messages: MessageLogEntry[] = [
  { id: "msg_1", to: "+233 5* *** **12", status: "delivered", createdAt: "2026-08-16T09:12:00.000Z" },
  { id: "msg_2", to: "+233 2* *** **45", status: "failed", createdAt: "2026-08-16T09:10:00.000Z" },
  { id: "msg_3", to: "+233 5* *** **99", status: "sent", createdAt: "2026-08-16T08:55:00.000Z" },
  { id: "msg_4", to: "+233 2* *** **01", status: "queued", createdAt: "2026-08-16T08:50:00.000Z" },
  { id: "msg_5", to: "+233 5* *** **77", status: "delivered", createdAt: "2026-08-15T14:30:00.000Z" },
];

let teamMembers: TeamMember[] = [
  { id: "tm_1", name: "Demo User", email: "demo@sendrplus.dev", role: "owner", invitedAt: "2026-01-15T00:00:00.000Z" },
  { id: "tm_2", name: "Kwesi Mensah", email: "kwesi@krontiva.africa", role: "developer", invitedAt: "2026-03-10T00:00:00.000Z" },
];

let walletBalance: WalletBalance = { balanceMinor: 250, currency: "GHS" };
let walletTransactions: WalletTransaction[] = [
  { id: "wt_1", type: "topup", amountMinor: 10000, reference: "PSK_REF_001", createdAt: "2026-08-01T00:00:00.000Z" },
  { id: "wt_2", type: "charge", amountMinor: -50, reference: "MSG_001", createdAt: "2026-08-16T09:12:00.000Z" },
  { id: "wt_3", type: "refund", amountMinor: 50, reference: "MSG_002", createdAt: "2026-08-16T09:10:00.000Z" },
];

export async function handleMockRequest(method: string, path: string, body: unknown): Promise<unknown> {
  if (path === "/v1/auth/login" || path === "/v1/auth/signup") {
    // Any email/password "succeeds" — there's no real auth to check in mock mode.
    return delay({ token: "mock-token", account });
  }

  if (path === "/v1/accounts/me") {
    if (method === "PATCH") {
      account = { ...account, ...(body as Partial<Account>) } as Account;
    }
    return delay(account);
  }

  if (path === "/v1/wallet") return delay(walletBalance);
  if (path === "/v1/wallet/transactions") return delay(walletTransactions);
  if (path === "/v1/wallet/topups/verify") {
    const { reference } = body as { reference: string };
    const transaction: WalletTransaction = {
      id: id("wt"),
      type: "topup",
      amountMinor: 10000,
      reference,
      createdAt: new Date().toISOString(),
    };
    walletTransactions = [transaction, ...walletTransactions];
    walletBalance = { ...walletBalance, balanceMinor: walletBalance.balanceMinor + transaction.amountMinor };
    return delay({ balance: walletBalance, transaction });
  }

  if (path === "/v1/api-keys" && method === "POST") {
    const input = body as { label: string; environment: ApiKeyEnvironment };
    const apiKey: ApiKey = {
      id: id("key"),
      label: input.label,
      keyPrefix: `sk_${input.environment}_${Math.random().toString(36).slice(2, 6)}`,
      environment: input.environment,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
    };
    apiKeys = [apiKey, ...apiKeys];
    return delay({ apiKey, secret: `${apiKey.keyPrefix}_${Math.random().toString(36).slice(2, 18)}` });
  }
  if (path === "/v1/api-keys") return delay(apiKeys);
  const revokeMatch = path.match(/^\/v1\/api-keys\/([^/]+)\/revoke$/);
  if (revokeMatch) {
    apiKeys = apiKeys.map((k) => (k.id === revokeMatch[1] ? { ...k, revokedAt: new Date().toISOString() } : k));
    return delay(undefined);
  }

  if (path === "/v1/sender-ids" && method === "POST") {
    const { value } = body as { value: string };
    const senderId: SenderId = {
      id: id("sid"),
      value,
      status: "pending",
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
    };
    senderIds = [senderId, ...senderIds];
    return delay(senderId);
  }
  if (path === "/v1/sender-ids") return delay(senderIds);

  if (path === "/v1/messages") return delay(messages);
  const disputeMatch = path.match(/^\/v1\/messages\/([^/]+)\/disputes$/);
  if (disputeMatch) {
    const { reason } = body as { reason: string };
    const dispute: Dispute = {
      id: id("disp"),
      messageId: disputeMatch[1],
      reason,
      status: "submitted",
      createdAt: new Date().toISOString(),
    };
    return delay(dispute);
  }

  if (path === "/v1/team-members/invite") {
    const { email, role } = body as { email: string; role: TeamRole };
    const member: TeamMember = {
      id: id("tm"),
      name: email.split("@")[0],
      email,
      role,
      invitedAt: new Date().toISOString(),
    };
    teamMembers = [...teamMembers, member];
    return delay(member);
  }
  if (path === "/v1/team-members") return delay(teamMembers);
  const teamMemberMatch = path.match(/^\/v1\/team-members\/([^/]+)$/);
  if (teamMemberMatch) {
    const memberId = teamMemberMatch[1];
    if (method === "DELETE") {
      teamMembers = teamMembers.filter((m) => m.id !== memberId);
      return delay(undefined);
    }
    if (method === "PATCH") {
      const { role } = body as { role: TeamRole };
      teamMembers = teamMembers.map((m) => (m.id === memberId ? { ...m, role } : m));
      return delay(teamMembers.find((m) => m.id === memberId));
    }
  }

  throw new Error(`No mock handler for ${method} ${path}`);
}
