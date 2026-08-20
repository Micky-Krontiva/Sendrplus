# SendrPlus Web — Project Context for Claude Code

This document is the working context for Claude Code operating in the `sendrplus-web` repository. Read this in full before making architectural decisions, generating code, or scaffolding the project.

---

## 1. Product Summary

SendrPlus is an SMS gateway that connects to MTN's messaging APIs and exposes a developer-facing API (`sendrplus.com/v1/messages/send`) for individuals and businesses to send SMS programmatically. This repo (`sendrplus-web`) is the **developer dashboard and marketing site** — it is not the API itself.

The backend lives in a fully separate repo, `sendrplus-api` (Go, deployed to AWS ECS/Fargate). This repo never contains Go code, business logic for message sending, or direct database access — it is a client of the API, nothing more.

## 2. Scope of This Repo

- Developer dashboard: account management, API key management, wallet top-ups (via Paystack), sender ID submission/status, message logs, delivery status, bulk campaign creation (templates, segmentation, scheduling UI).
- Marketing/public site: landing pages, docs, pricing.
- Authentication for dashboard users (both individual and business accounts, with business accounts supporting multiple team members with roles: owner, admin, developer, billing).

This repo does **not** implement SMS sending, MTN integration, queueing, or any backend business logic — all of that lives in `sendrplus-api` and is accessed exclusively via HTTP calls to the API.

## 3. Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) |
| Hosting | Vercel |
| API communication | HTTP calls to `sendrplus-api`, via a typed client (ideally generated from an OpenAPI spec maintained in `sendrplus-api`) |

## 4. Repo Relationship & Communication

- `sendrplus-api` and `sendrplus-web` are **separate repositories with separate deploy pipelines** — this is a deliberate choice, not an oversight. Do not attempt to merge them into a monorepo or share a `node_modules`/build pipeline with the Go repo.
- Communication is over HTTP only, using an environment variable for the API base URL:
  ```
  NEXT_PUBLIC_API_URL=http://localhost:8080   # dev
  NEXT_PUBLIC_API_URL=https://api-staging.sendrplus.com   # staging
  NEXT_PUBLIC_API_URL=https://api.sendrplus.com   # production
  ```
- CORS: the Go API allows this dashboard's origin explicitly (`localhost:3000` in dev, the real dashboard domain in staging/prod) for browser-invoked calls. This does not affect the third-party-facing `/v1/messages/send` endpoint, which is called server-to-server by SendrPlus's own API customers, not from this app.
- If SendrPlus later adds more JS/TS packages (e.g., a client SDK, a docs site), those may be consolidated into a Turborepo monorepo on the JS side specifically — but `sendrplus-api` remains a separate repo regardless. Do not build in an assumption that Go code will ever live alongside this app.

## 5. Local Dev Setup

- Run via `npm run dev` (or the team's chosen package manager) — not inside the Go repo's Docker Compose stack by default, so frontend engineers aren't required to run Kafka/Postgres/workers locally just to build UI.
- Point `NEXT_PUBLIC_API_URL` at either a locally running `sendrplus-api` instance or a shared dev/staging API, depending on what the engineer needs.
- If a fully containerized full-stack dev environment is wanted later, this app can be added as an additional service in the `sendrplus-api` repo's `docker-compose.yml` (via a build context pointing at this sibling repo) — but this is optional, not the default setup.

## 6. Suggested Folder Structure

```
sendrplus-web/
├── app/
│   ├── (dashboard)/
│   │   ├── messages/          # message logs, delivery status
│   │   ├── wallet/            # balance, top-up via Paystack, transaction history
│   │   ├── sender-ids/        # submit/view sender ID approval status
│   │   ├── campaigns/         # bulk/marketing campaign creation, templates, segmentation, scheduling
│   │   ├── team/              # business account team member management (owner/admin/developer/billing roles)
│   │   ├── api-keys/
│   │   └── settings/
│   ├── (marketing)/
│   │   ├── pricing/
│   │   └── docs/
│   └── api/                   # Next.js route handlers, only if a thin BFF layer is needed (e.g. to keep secrets off the client) — not a substitute for sendrplus-api
├── components/
├── lib/
│   ├── api-client.ts           # typed client for sendrplus-api calls
│   └── auth.ts
├── public/
├── .env.local
├── next.config.js
└── package.json
```

## 7. Account Model Context (as understood by this app)

The API models individuals and businesses as a shared `accounts` entity with a type discriminator — this app's auth/UI should reflect that same shape rather than treating individual and business as fundamentally different products:

- Individual accounts: single implicit user, KYC via Ghana Card.
- Business accounts: multiple team members with roles (owner, admin, developer, billing), KYC via business registration documents.

KYC submission and sender ID approval are **manual review** processes on the backend — this app's UI should reflect pending/approved/rejected states clearly and set expectations that review is not instant, without needing to know internal review SLAs (those live in the backend team's process, not this app's logic).

## 8. Billing / Wallet UX Context

- Prepaid wallet model: users top up an SMS credit balance (minimum top-up: GHS 1) and are charged per SMS sent.
- Payments processed via **Paystack**, supporting multiple channels (mobile money, card, bank) through one integration — this app should use Paystack's client-side SDK/redirect flow for the top-up experience, not reimplement payment logic.
- Low-balance alerts are sent to developers via webhook (backend-triggered) — this app can also surface balance state directly in the dashboard UI as a real-time/polled indicator.
- Refunds: failed sends auto-credit automatically (backend-driven, reflected in transaction history); disputed deliveries go through manual support review — this app should provide a way for users to flag a dispute, not resolve it client-side.

## 9. Instructions for Claude Code

- Never implement SMS-sending, MTN integration, or queueing logic in this repo — if a feature seems to need that, it belongs in `sendrplus-api` and this app should call it via HTTP.
- Do not introduce shared build tooling, workspace linking, or a monorepo structure with `sendrplus-api` — they are intentionally separate.
- Treat the account/business/team model, wallet, sender ID, and KYC review states as defined by the backend (see section 7–8) — this app reflects those states, it does not own that logic.
- When in doubt about a requirement not covered here, flag it explicitly rather than assuming — the product has an evolving PRD with several decisions already locked in on the backend side, and unstated frontend details should be treated as open questions for the team, not silently decided.
