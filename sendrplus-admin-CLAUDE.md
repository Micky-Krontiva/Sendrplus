
# SendrPlus Admin — Project Context for Claude Code

This document is the working context for Claude Code operating in the (not-yet-created) `sendrplus-admin` repository. Read this in full before making architectural decisions, generating code, or scaffolding the project.

**Note:** This is a third, separate repo alongside `sendrplus-api` (Go backend) and `sendrplus-web` (customer-facing developer dashboard) — see their respective `-CLAUDE.md` files in this workspace for shared context. `sendrplus-admin` is **internal-only**: it is used by SendrPlus staff (product owners, support, compliance), never by SendrPlus's SMS-API customers. Do not confuse it with `sendrplus-web`.

---

## 1. Product Summary

`sendrplus-admin` is SendrPlus's internal operations console. It gives SendrPlus staff (not customers) the ability to:

- Review and act on **KYC submissions** (approve/reject, Ghana Card for individuals, business registration docs for businesses).
- Review and act on **sender ID submissions** (approve/reject against `reserved_sender_ids`).
- **Search and manage accounts** (view detail, suspend/reactivate, view team members).
- **Review and resolve disputes** flagged from `sendrplus-web` (delivery disputes go through manual support review per the backend PRD).
- **Issue manual refunds** where the automatic wallet auto-credit-on-failed-send doesn't apply.
- View **business/product KPIs**: revenue, wallet top-up volume, message volume and delivery success rates, signups, sender ID/KYC review throughput and queue depth.

This repo implements **no SMS-sending, MTN integration, or queueing logic** — same rule as `sendrplus-web`. It is a client of `sendrplus-api`'s (currently nonexistent) admin API surface, nothing more.

## 2. Scope

**In scope for v1:**
- Ops queues: KYC review, sender ID review, dispute review — each with approve/reject/resolve actions.
- Account search/detail view, suspend/reactivate.
- Manual refund issuance.
- Read-only KPI overview: revenue, message volume, growth, review-queue throughput.
- Audit log of every mutating action taken in this app.

**Explicitly out of scope for v1:**
- Anything customer-facing (that's `sendrplus-web`).
- Self-service analytics/BI exploration (this is an ops console, not a data-warehouse UI) — if deep ad-hoc analytics becomes a real need later, consider pointing a BI tool at a read replica/warehouse separately rather than building it into this app.
- Editing wallet balances directly outside the defined refund flow.

## 3. Repo Relationship

- Three repos total: `sendrplus-api` (Go, source of truth), `sendrplus-web` (Next.js, customer dashboard), `sendrplus-admin` (Next.js, this repo). All three have separate deploy pipelines. Do not merge any of them into a monorepo.
- `sendrplus-admin` talks to `sendrplus-api` over HTTP, same as `sendrplus-web` does — but see §4, it needs an **admin API surface that does not yet exist in `sendrplus-api` today**.
- Unlike `sendrplus-web`, the browser in this app should **never** call `sendrplus-api` directly. All calls proxy through this app's own Next.js server (route handlers / Server Actions) holding a server-side service credential. The admin API surface in `sendrplus-api` does not need CORS exposure to any browser origin — smaller attack surface for an app that can approve refunds and suspend accounts.

## 4. ⚠️ Backend Dependency — Not Yet Built (flag, don't assume)

`sendrplus-api-CLAUDE.md` (as of 2026-08-17) describes only the public `/v1/messages/send` surface and `api_keys`/customer auth. **There is no admin/internal API, admin DB role, or audit log table defined anywhere in the backend PRD yet.** This needs an explicit decision from the backend team before ops actions can be wired to anything real — do not guess at endpoint shapes the way `sendrplus-web`'s Day 1 had to guess at `/v1/auth/login`.

Recommended shape to propose to the backend team (consistent with `sendrplus-api`'s existing two-binary, least-privilege-role architecture):

- A **third binary**, `cmd/admin`, alongside `cmd/api` and `cmd/worker` — separate deploy/scaling unit, mounted on an internal-only listener/ALB, not reachable from the public internet.
- A dedicated **admin Postgres role**: read access to KPI-relevant tables/views, write access scoped narrowly to `kyc_submissions`, `sender_ids`, `wallet_transactions` (refund path only), and account status — not broad `accounts`/`api_keys` write access.
- A new `audit_log` table (actor, action, target entity/id, before/after snapshot, timestamp) — every mutating call through `cmd/admin` writes one row. Required given the GDPA compliance posture already committed to in `sendrplus-api-CLAUDE.md` §12.
- Service-to-service auth between this app's server and `cmd/admin` (e.g. a signed internal JWT asserting the Entra ID identity that initiated the action, or mTLS) — needs an explicit answer from backend, don't invent one silently.

Until this exists, build against a hand-typed contract in `lib/types.ts` (exactly as `sendrplus-web` did) and **flag every guessed endpoint/shape as an open question**, not a decision.

## 5. Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) — same stack as `sendrplus-web` for team familiarity |
| Hosting | Vercel, with Vercel's access protection enabled (this app should never be reachable by an unauthenticated request, even transiently) |
| Auth | Auth.js (NextAuth) with the **Microsoft Entra ID provider**, restricted to the SendrPlus tenant/domain — reuses your org's existing Microsoft 365 identity, no separate password flow to build or a user to deprovision manually |
| API communication | Server-side only (route handlers/Server Actions) → `sendrplus-api`'s admin surface. No client-side fetches to `sendrplus-api` from the browser. |
| Roles within the app | At minimum `viewer` (KPIs only) and `operator` (can act on queues/refunds) — mirror this against Entra ID group membership rather than inventing a separate role store if possible |

## 6. Suggested Folder Structure

```
sendrplus-admin/
├── app/
│   ├── (ops)/
│   │   ├── kyc/            # review queue, approve/reject
│   │   ├── sender-ids/     # review queue, approve/reject
│   │   ├── accounts/       # search, detail, suspend/reactivate
│   │   ├── disputes/       # manual review, resolve
│   │   └── refunds/        # manual refund issuance
│   ├── (insights)/
│   │   ├── overview/       # revenue, volume, growth, queue-throughput KPIs
│   │   ├── messages/       # delivery success rates by provider/endpoint
│   │   └── revenue/        # wallet/Paystack revenue reporting
│   ├── (auth)/
│   └── api/                 # server-side proxy layer to sendrplus-api's admin surface — the ONLY place calls originate
├── components/
├── lib/
│   ├── admin-api-client.ts  # server-only client; never imported into a client component
│   ├── auth.ts               # Auth.js config, Entra ID provider, domain/group restriction
│   └── audit.ts              # helper asserting every mutating action logs before returning success
├── .env.local
└── package.json
```

## 7. Security & Compliance Requirements

- Every mutating action (KYC/sender-ID approve-reject, refund, account suspend, dispute resolution) **must** produce an audit log entry via the backend — this app should treat "action succeeded but wasn't audited" as a failure, not a partial success.
- No PII (phone numbers, raw KYC documents) rendered further than necessary for the reviewer's decision; follow the same masking discipline `sendrplus-api` applies elsewhere (e.g. don't fetch/display more of a Ghana Card image than the review flow needs, don't log it).
- This app is a higher-privilege blast radius than `sendrplus-web` — treat any ambiguity about what an action does as a reason to stop and confirm with the team, not to guess toward the more permissive interpretation.
- Access is restricted to internal staff only; there is no self-signup. Provisioning is via Entra ID group membership, not an in-app invite flow.

## 8. Instructions for Claude Code

- Never implement SMS-sending, MTN integration, or queueing logic here — same rule as `sendrplus-web`.
- Never have a client component call `sendrplus-api` directly — all calls go through this app's own server layer.
- Do not invent the admin API's endpoint shapes, auth mechanism, or DB role scoping — these are open questions for the backend team (§4). Hand-type a best-guess contract and flag it explicitly, the way `sendrplus-web-MILESTONE.md` flagged its unconfirmed auth endpoints.
- Do not build a role/permission store from scratch before checking whether Entra ID group membership can be reused directly.
- Do not add self-service BI/analytics exploration features — this is an ops console, not a data-warehouse UI (see §2).
- When in doubt about a requirement not covered here, flag it explicitly rather than assuming.
