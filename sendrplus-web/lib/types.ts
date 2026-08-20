/**
 * Shapes mirrored from the sendrplus-api data model (sendrplus-api-CLAUDE.md §6, as of the
 * version reviewed 2026-08-17). This app does not own this model — it reflects whatever the API
 * actually returns. sendrplus-api has no OpenAPI spec yet and its *response* shapes (as opposed
 * to its DB schema) are unconfirmed, so treat every type below as provisional. See per-type notes
 * for what's schema-backed vs. guessed.
 *
 * OPEN QUESTION raised by reading sendrplus-api-CLAUDE.md §6 and §9: `team_members` has a
 * `user_id` fk, but no `users` table is described anywhere in the API doc. That implies login
 * identity (email/password) may live on a separate `users` entity distinct from `accounts` —
 * i.e. a user could in principle belong to more than one account. This file currently models
 * `email`/`name` directly on `Account` (the simpler, more common shape for a product like this),
 * which may be wrong. Confirm with the backend team before building anything that assumes one
 * user == one account.
 */

export type AccountType = "individual" | "business";

export type TeamRole = "owner" | "admin" | "developer" | "billing";

/**
 * sendrplus-api's `accounts` table has a `status` column, but its values aren't enumerated in
 * the API doc — this is a guess at what an account lifecycle status might look like, not
 * confirmed. Don't confuse this with KYC review status (see `KycSubmission` below); the API
 * models those as two separate things.
 */
export type AccountStatus = "active" | "suspended";

export interface BaseAccount {
  id: string;
  email: string;
  name: string;
  status: AccountStatus;
  createdAt: string;
}

export interface IndividualAccount extends BaseAccount {
  type: "individual";
}

export interface BusinessAccount extends BaseAccount {
  type: "business";
  /** Mirrors `business_profiles.company_name`. */
  businessName: string;
  registrationNumber: string;
  billingContactEmail: string;
  /**
   * The current session's role for this account, derived from `team_members` — not a column on
   * `accounts`/`business_profiles` itself. A business account has many team members; this is
   * "my role", not "the account's role".
   */
  role: TeamRole;
}

export type Account = IndividualAccount | BusinessAccount;

export function isBusinessAccount(account: Account): account is BusinessAccount {
  return account.type === "business";
}

/**
 * Mirrors `kyc_submissions` (sendrplus-api-CLAUDE.md §6) — a list of submissions per account,
 * not a single status field. An account with no submissions yet has an empty list; there is no
 * "unsubmitted" status on the API side, that's purely this app inferring "no rows yet".
 */
export type KycReviewStatus = "pending" | "approved" | "rejected";

export interface KycSubmission {
  id: string;
  documentType: string;
  status: KycReviewStatus;
  submittedAt: string;
  reviewedAt: string | null;
}

export type SenderIdStatus = "pending" | "approved" | "rejected";

export interface SenderId {
  id: string;
  value: string;
  status: SenderIdStatus;
  submittedAt: string;
  reviewedAt: string | null;
}

/** Mirrors `wallets` (account_id, balance, currency). Assumes `balance` is in minor units — unconfirmed. */
export interface WalletBalance {
  balanceMinor: number;
  currency: string;
}

/** Mirrors `wallet_transactions.type` (sendrplus-api-CLAUDE.md §6) — this enum is schema-backed. */
export type WalletTransactionType = "topup" | "charge" | "refund";

export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  amountMinor: number;
  reference: string;
  createdAt: string;
}

/**
 * Mirrors `messages_metadata` (sendrplus-api-CLAUDE.md §6) — deliberately has NO plaintext
 * phone number field. The schema stores only `phone_number_hash`; the real number lives
 * encrypted in `message_content`, separated specifically so it isn't casually exposed. OPEN
 * QUESTION: it's unconfirmed whether the API ever returns a displayable form of the destination
 * number (e.g. a masked "+233 5* *** **12") for the message log UI, or nothing at all. Don't
 * assume `to` is a full raw phone number when wiring this up in Day 2.
 */
export type MessageDeliveryStatus = "queued" | "sent" | "delivered" | "failed";

export interface MessageLogEntry {
  id: string;
  /** Possibly masked, possibly absent — see the note above. Unconfirmed against a spec. */
  to: string;
  status: MessageDeliveryStatus;
  createdAt: string;
}

/**
 * Mirrors `api_keys` (id, account_id, key_hash, environment, status, rate_limit_tier). Since
 * `key_hash` is stored, the full key value is presumably only ever shown once at creation time —
 * this type assumes the list/read endpoints return a non-secret prefix for display, which is a
 * common pattern but not confirmed here.
 */
export type ApiKeyEnvironment = "sandbox" | "live";

export interface ApiKey {
  id: string;
  label: string;
  keyPrefix: string;
  environment: ApiKeyEnvironment;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

/** The one-time response from creating a key — `secret` is shown once and never retrievable again. */
export interface CreatedApiKey {
  apiKey: ApiKey;
  secret: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  invitedAt: string;
}

/**
 * Disputes have NO backing schema in sendrplus-api-CLAUDE.md at all — the backend PRD only
 * describes the *process* ("disputed deliveries go through manual support review against MTN's
 * delivery receipt data"), not a `disputes` table or endpoint. Everything here is a frontend
 * guess at a reasonable shape for "submit and see status of a dispute I raised" — flag this to
 * the backend team rather than trusting the endpoint path or fields.
 */
export type DisputeStatus = "submitted" | "under_review" | "resolved";

export interface Dispute {
  id: string;
  messageId: string;
  reason: string;
  status: DisputeStatus;
  createdAt: string;
}
