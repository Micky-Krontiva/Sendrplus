# SendrPlus API — Project Context for Claude Code

This document is the working context for Claude Code operating in the `sendrplus-api` repository. Read this in full before making architectural decisions, generating code, or scaffolding the project.

**Note:** `sendrplus-api` is a separate project/repo from `sendrplus-web` (this workspace currently only contains the `sendrplus-web` frontend — see `sendrplus-web-CLAUDE.md` and `sendrplus-web-MILESTONE.md`). This file is kept here purely as shared reference context so the frontend's assumptions about the backend contract can be reconciled against it; nothing in `sendrplus-web` should attempt to implement what's described below.

---

## 1. Product Summary

SendrPlus is an SMS gateway that connects to MTN's messaging APIs and exposes a single developer-facing API endpoint (`sendrplus.com/v1/messages/send`) for individuals and businesses to send SMS programmatically. Core priority: **fast, reliable SMS delivery** with strong security/compliance posture around PII.

This repo (`sendrplus-api`) is the backend: the public API, the async worker pool that talks to MTN, and all supporting domain logic (accounts, wallet, sender ID approval, KYC, inbound messaging, bulk campaigns).

The companion repo `sendrplus-web` (Next.js, deployed separately to Vercel) is the dashboard/frontend and is **not** part of this codebase — this repo should never assume Node.js/JS tooling is present or required.

## 2. Product Scope (v1)

**In scope for v1:**
- Outbound SMS sending via MTN, exposed through `POST /v1/messages/send`.
- Inbound SMS (MO messages) delivered to developers via webhook.
- Full session-based USSD menu support.
- Marketing/bulk campaign tooling: templates, recipient segmentation, scheduling.
- Individual and business account types, with multi-user team access for businesses.
- Prepaid SMS credit wallet billing model (top up, per-SMS charge).
- Manual KYC verification (Ghana Card for individuals, business registration docs for businesses).
- Business-owned sender ID approval flow, validated against a reserved sender ID list maintained by SendrPlus.
- Per-business-account MTN credentials (`client_id`/`client_secret`) with self-service rotation.

**Explicitly out of scope for v1:**
- Multi-provider SMS failover (MTN only, for now — architecture should not preclude adding providers later, but don't build abstractions speculatively for it).

## 3. Users

- **Individual accounts** — solo developers, single-user, KYC via Ghana Card.
- **Business accounts** — multi-user (`team_members` with roles: owner, admin, developer, billing), KYC via business registration documents.

Both account types share the same underlying account model — do not build individual and business as separate schemas/code paths. See section 6.

## 4. Architecture Overview

```
Developer → sendrplus.com/v1/messages/send (Go API)
   → validate, auth, wallet balance check, idempotency check → persist → enqueue
Queue (Kafka, with priority separation between transactional and bulk/marketing traffic)
   → Worker pool (Go) → MTN SMS API (OAuth2 client_credentials, per-business-account credentials, cached token)
   → status updates → webhook to developer
```

Key architectural principles:
- **API responses must not block on MTN.** `/v1/messages/send` validates, persists, enqueues, and returns `202 Accepted` with a `message_id`. Actual MTN delivery happens asynchronously via the worker pool.
- **Two separate binaries**, sharing internal packages: `cmd/api` (HTTP server) and `cmd/worker` (queue consumer). They scale and deploy independently.
- **Idempotency at two layers**: API-level (`Idempotency-Key` header, developer retries) and worker-level (dedupe against MTN using a correlator ID, guard against queue redelivery).
- **Priority queuing**: transactional sends (OTPs, alerts) must not be delayed by bulk/marketing campaign traffic. Model this as separate Kafka topics or partitioned priority, consumed with weighted fairness.
- **PII discipline**: phone numbers and message bodies are PII. Encrypt at rest (application-layer encryption preferred over DB-level, so keys never touch the database). Never log raw phone numbers or message content.

## 5. Tech Stack

| Layer | Choice |
|---|---|
| Language | Go |
| HTTP framework | Fiber or Chi (lightweight, low overhead) |
| Message queue | Kafka (Redpanda locally for dev — Kafka-wire-compatible, lighter footprint) |
| Primary database | PostgreSQL, with Row-Level Security enabled from v1 |
| Cache | Redis (OAuth token cache, idempotency keys, rate-limit counters) |
| SMS provider | MTN APIs (OAuth2 client_credentials flow) |
| Payments | Paystack (wallet top-ups; mobile money, card, bank via one integration) |
| Containerization | Docker, multi-stage builds, distroless runtime images |
| Local orchestration | Docker Compose |
| Target hosting | AWS ECS/Fargate (region chosen for latency to MTN's API) |

## 6. Data Model Guidance

Do not model individual and business accounts as separate tables. Use a shared `accounts` table with a type discriminator, and let business-specific data hang off it:

- `accounts` (id, account_type: individual|business, name, status, created_at)
- `business_profiles` (account_id fk, company_name, registration_number, billing_contact_email) — only for business accounts
- `team_members` (account_id fk, user_id fk, role: owner|admin|developer|billing) — businesses can have multiple users; individuals have an implicit single member
- `api_keys` (id, account_id fk, key_hash, environment: sandbox|live, status, rate_limit_tier)
- `messages_metadata` (id, account_id fk, api_key_id fk, status, mtn_correlator_id, phone_number_hash, provider, attempt_count, created_at, updated_at) — no PII here
- `message_content` (message_id fk, phone_number_encrypted, body_encrypted, purge_after) — PII lives here only, separated so retention/purge jobs never touch delivery-status history
- `idempotency_keys` (key, account_id fk, request_hash, message_id fk nullable, response_snapshot jsonb, status, created_at, expires_at) — consider Redis instead of Postgres for this table if sub-ms lookups matter more than durability
- `wallets` (account_id fk, balance, currency)
- `wallet_transactions` (account_id fk, type: topup|charge|refund, amount, reference, created_at)
- `sender_ids` (account_id fk, sender_id, status: pending|approved|rejected, submitted_at, reviewed_at)
- `reserved_sender_ids` (sender_id, source: mtn_sync|manual, reserved_at) — populated from MTN integration data
- `kyc_submissions` (account_id fk, document_type, document_reference, status: pending|approved|rejected, reviewed_by, reviewed_at)

Message content retention: **1 year**, then purged via scheduled job. Delivery-status/audit metadata in `messages_metadata` is retained separately and longer.

## 7. Database Roles (least privilege)

Create distinct Postgres roles, each scoped to only what that part of the system needs:

- **API write path role** — insert/select on `messages_metadata`, `idempotency_keys`; select-only on `accounts`, `api_keys` for auth checks. No access to `message_content` unless actively handling a send.
- **Worker role** — select/update on `messages_metadata`; explicitly no access to `accounts`, `api_keys`, `business_profiles`. Decrypt PII in application memory just before the MTN call, not via a DB function.
- **Webhook/DLR handler role** — select/update on `messages_metadata`, delivery receipt tables only.
- **Read-only/analytics role** — select on a view that excludes/masks `phone_number` and `body` columns entirely.
- **Migration/admin role** — full schema access, used only by the CI/CD migration step, never by the running application.

Layer **Row-Level Security** on top for defense-in-depth on multi-tenant tables (e.g., restrict `SELECT` on `messages_metadata` to the connecting account's session context).

## 8. Idempotency Design

- Developer-facing: `Idempotency-Key` header on `POST /v1/messages/send`, scoped per `account_id`. Store request hash + response snapshot; replay on duplicate key with matching payload; `409` on a key reused with a different payload or currently in-flight.
- Worker-facing: use the internal message UUID as MTN's `clientCorrelatorId`. Check `messages_metadata.status` before calling MTN; use `SELECT ... FOR UPDATE SKIP LOCKED` or a Redis lock to prevent two workers processing the same queued message concurrently.

## 9. Folder Structure

```
sendrplus-api/
├── cmd/
│   ├── api/
│   │   └── main.go
│   └── worker/
│       └── main.go
├── internal/
│   ├── account/
│   ├── message/
│   ├── wallet/
│   ├── senderid/
│   ├── kyc/
│   ├── mtn/
│   ├── queue/
│   ├── paystack/
│   ├── httpapi/
│   │   ├── router.go
│   │   ├── middleware/
│   │   │   ├── auth.go
│   │   │   ├── idempotency.go
│   │   │   └── ratelimit.go
│   │   └── handlers/
│   └── config/
├── migrations/
├── pkg/
├── deploy/
│   ├── docker/
│   │   ├── Dockerfile.api
│   │   └── Dockerfile.worker
│   └── ecs/
├── docker-compose.yml
├── go.mod
├── go.sum
└── README.md
```

`internal/` packages are shared between `cmd/api` and `cmd/worker` — no logic duplication between the two entrypoints.

## 10. Docker / Local Dev Setup

- Multi-stage Dockerfiles: build stage on `golang:1.23-alpine`, runtime on `gcr.io/distroless/static-debian12` (no shell, minimal attack surface, small image).
- Separate `Dockerfile.api` and `Dockerfile.worker`, matching the two-binary structure.
- `docker-compose.yml` for local dev brings up: `api`, `worker` (with multiple replicas to sanity-check consumer-group correctness), `postgres`, `redis`, and `kafka` (use Redpanda locally — Kafka-wire-protocol compatible, lighter than running Kafka + Zookeeper).
- Config is env-var driven; the `config` package must fail fast on startup if required secrets are missing — never let a misconfigured instance come up "healthy."
- Migrations run as a separate CI/CD step or job, never automatically on pod/container startup (avoids race conditions across multiple replicas starting simultaneously).

## 11. Environments

- **Development**: Docker Compose, local.
- **Staging**: mirrors production config, used for integration testing against MTN's sandbox/production APIs.
- **Production**: AWS ECS/Fargate, same container image promoted from staging (never rebuilt per environment), rolling deploys with health checks.

Build once, promote the same image tag through environments — configuration (env vars, secrets) is what differs per environment, not the binary.

## 12. Security & Compliance Requirements

- Phone numbers and message content are PII: encrypted at rest (application-layer), excluded from all logs/APM traces, access-restricted via DB roles and RLS.
- Compliant with Ghana's Data Protection Act (GDPA).
- KYC required for both individual and business accounts before sender ID approval — manual review at launch, architecture should not preclude a future NIA (National Identification Authority) integration for automated verification.
- Sender ID approval owned entirely by SendrPlus — validate submissions against `reserved_sender_ids`, do not defer this to MTN.
- MTN credentials are per-business-account, encrypted at rest, with self-service rotation supporting a 24–48 hour grace period (old and new credentials both valid during the window), plus a notification (webhook/email) triggered on rotation.
- Refunds: failed sends auto-credit the wallet automatically (no manual step); disputed deliveries go through manual support review against MTN's delivery receipt data.
- Rate limiting: a technical per-API-key rate limit (requests/sec, burst) is enforced independently of and in addition to wallet-balance gating. Launch with a single conservative default tier for all accounts; do not build differentiated tiers without real usage data.

## 13. Non-Functional Requirements

- API response latency for `/v1/messages/send`: low tens of milliseconds (excludes actual MTN delivery time).
- No duplicate sends on retry, at either the API or worker layer.
- Circuit breaker around MTN calls to fail fast during MTN outages rather than piling up blocked workers.
- Worker pool scales horizontally with queue depth.
- Observability: per-message latency (queue time + MTN round-trip), success/failure rates by MTN endpoint, token refresh health, queue depth — instrument from day one.

## 14. Instructions for Claude Code

- Follow the folder structure in section 9 exactly; do not introduce a different layout without discussing it first.
- Do not build individual/business accounts as separate schemas or duplicated code paths — see section 6.
- Do not put PII-decryption logic in SQL/DB functions — decrypt in application memory only, immediately before use.
- Do not implement migrations that run automatically on service startup.
- Do not add speculative multi-provider SMS abstractions beyond what's needed to keep the MTN adapter cleanly isolated in `internal/mtn/`.
- When in doubt about a requirement not covered here, flag it explicitly rather than assuming — this project has an evolving PRD with several decisions already locked in (see sections above), and unstated details should be treated as open questions for the team, not silently decided.
