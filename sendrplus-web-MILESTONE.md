# SendrPlus Web — 2-Day Milestone Plan

Scope: initial scaffold and core functionality for the `sendrplus-web` developer dashboard and marketing site, per `sendrplus-web-CLAUDE.md`. This repo is a client of `sendrplus-api` only — no SMS-sending, MTN, or queueing logic is implemented here.

---

## Day 1 — Foundation: Scaffold, Auth, API Client, Layout

**Goal:** a running Next.js app with the agreed folder structure, an authenticated shell, and a working connection to `sendrplus-api`.

### Tasks

- [x] Scaffold Next.js (App Router) project; set up `npm run dev` for standalone frontend development (no Go/Docker dependency).
- [x] Establish folder structure per CLAUDE.md §6: `(dashboard)` and `(marketing)` route groups, `components/`, `lib/`. (Added an `(auth)` route group too — not in the original spec, see open questions.)
- [x] Configure `NEXT_PUBLIC_API_URL` env handling for dev/staging/prod (`.env.local` + docs).
- [x] Build `lib/api-client.ts`: typed HTTP client for `sendrplus-api` (base URL, auth header injection, error handling conventions). No OpenAPI spec was available — flagged below, endpoint shapes are hand-typed and unconfirmed.
- [x] Implement `lib/auth.ts` and auth screens (login, signup) supporting the shared `accounts` model with type discriminator (individual vs. business).
- [x] Build dashboard shell: nav/layout reflecting `(dashboard)` sections (messages, wallet, sender-ids, campaigns, team, api-keys, settings) as route stubs.
- [x] Scaffold marketing site skeleton: landing page, `pricing/`, `docs/` route stubs.
- [ ] Confirm CORS works against a local or shared dev `sendrplus-api` instance (browser-invoked calls only). **Blocked**: no `sendrplus-api` instance available to test against yet. Client is built to need only `Access-Control-Allow-Origin` (bearer-token auth, no cookies) — see `sendrplus-web/README.md`.

### Deliverables

- App boots locally and renders an empty-but-navigable dashboard shell plus marketing page stubs. ✅
- Auth flow (login/signup/logout, session guard on dashboard routes) is fully implemented and calls `sendrplus-api` per the assumed contract, but **has not been verified against a real backend** — there's nothing running at `NEXT_PUBLIC_API_URL` yet.
- Typed API client in place and used by the auth flow. ✅

### Open questions to flag (not decide silently)

- Availability of an OpenAPI spec from `sendrplus-api` for client generation. **Still open** — the full `sendrplus-api-CLAUDE.md` PRD has since been reviewed (2026-08-17) and confirms the DB schema, but that's not the same as a response-shape spec; `lib/api-client.ts`/`lib/types.ts` are still hand-typed guesses that need reconciling against the real API.
- **Dashboard auth mechanism is entirely unspecified by the backend PRD.** `sendrplus-api-CLAUDE.md` describes `api_keys` for programmatic access only — no login/session/JWT endpoint for human dashboard users appears anywhere in it. `/v1/auth/login`, `/v1/auth/signup`, `/v1/accounts/me` in `lib/api-client.ts` are unconfirmed guesses; this needs an explicit answer from the backend team.
- **Possible `users` vs. `accounts` split.** The backend's `team_members` table has a `user_id` fk with no corresponding `users` table described — login identity may be a separate entity from `accounts` (a user could belong to >1 account). `sendrplus-web/lib/types.ts` currently assumes email/name live directly on `Account`; flagged there, not yet reconciled.
- **KYC is modeled as a list of submissions** (`kyc_submissions`: document_type, status, reviewed_by/at) rather than a single status field on the account. `lib/types.ts` now has a separate `KycSubmission` type instead of `Account.kycStatus` — needs confirming once the relevant endpoint is known.
- **Message log recipient field is likely not a raw phone number.** `messages_metadata` stores only `phone_number_hash` per the PII-discipline requirements in the backend PRD (encrypt at rest, never log raw numbers). Unconfirmed whether the message log API returns a masked number or nothing recipient-identifying — don't build Day 2's message log assuming a full plaintext number.
- Session/token storage approach (cookie vs. localStorage) if not already decided by the backend team. **Still open** — implemented as a localStorage bearer token to have a working app (see `sendrplus-web/lib/session.ts`); not confirmed with the backend team.
- Auth screen routing wasn't specified in CLAUDE.md §6 — added `/login` and `/signup` via a new `(auth)` route group.
- No dashboard "home"/overview route is specified (route groups give `(dashboard)` no root path). Login/signup currently redirect to `/messages` as a default landing spot.

### Exit Criteria (gate to start Day 2)

- [x] `npm run dev` boots with zero config beyond `.env.local`; no Go/Docker dependency required.
- [x] Folder structure matches CLAUDE.md §6 (`(dashboard)`, `(marketing)`, `components/`, `lib/`) — reviewable in a diff/PR.
- [ ] A user can complete login/signup end-to-end against a live `sendrplus-api` instance (local or shared dev) and land on the dashboard shell. **Blocked** — no live `sendrplus-api` instance to test against yet; the flow is implemented and was exercised with a mocked API response (auth guard, redirect, and shell all confirmed working) but not against a real backend.
- [x] `lib/api-client.ts` is the only place HTTP calls to `sendrplus-api` are made from (no ad hoc `fetch` calls in auth code).
- [x] All 7 dashboard route stubs (messages, wallet, sender-ids, campaigns, team, api-keys, settings) render without errors when navigated to. Verified via headless-browser smoke test (screenshots + zero console errors), including the Team business-account gate in both states.
- [x] Marketing route stubs (landing, `pricing/`, `docs/`) render without errors. Verified via headless-browser smoke test.
- [ ] A browser-invoked API call from the running app to `sendrplus-api` succeeds without a CORS error. **Blocked** — same reason as above; nothing to call yet.
- [x] Open questions list is non-empty only where genuinely unresolved — no silent assumptions made in their place.

---

## Day 2 — Core Dashboard Features

**Goal:** the primary developer-facing workflows are functional against the live API: wallet, API keys, sender IDs, message logs, and business team management.

### Tasks

- [x] **Wallet (`wallet/`):** balance display, Paystack top-up flow (client-side inline checkout, minimum top-up GHS 1), transaction history list, low-balance UI indicator.
- [x] **API Keys (`api-keys/`):** list, create, and revoke keys.
- [x] **Sender IDs (`sender-ids/`):** submission form and status view (pending/approved/rejected), with copy that sets expectations of manual review turnaround without hardcoding SLAs.
- [x] **Messages (`messages/`):** message log list with delivery status.
- [x] **Team (`team/`):** business-account team member management UI for roles (owner, admin, developer, billing) — gated to business account type.
- [x] **Settings (`settings/`):** basic account settings page.
- [x] Wire a dispute-flagging action for delivery issues (UI only — routes to manual support review, not resolved client-side).
- [x] Responsive pass and smoke test across dashboard routes. Found and fixed two real bugs this way (see below) — not just a visual check.
- [ ] Deploy scaffold to Vercel (preview/staging environment) pointed at `api-staging.sendrplus.com`. **Deferred by explicit decision (2026-08-17)**: hold off until `sendrplus-api` exists — no point standing up a staging deployment with nothing real at `api-staging.sendrplus.com` to point it at.

### Deliverables

- All `(dashboard)` sections are built and wired to call `sendrplus-api` per the assumed contract (see Day 1's open questions — still unresolved), and were exercised end-to-end against a mocked API in a real headless browser (every route, every create/revoke/invite/dispute/top-up interaction, desktop + mobile viewports) with zero console errors. **Not yet verified against a real backend** — same caveat as Day 1's auth flow, for the same reason (no `sendrplus-api` instance exists yet).
- Vercel preview deployment: **deferred**, see above — not attempted this session.

### Out of scope for this milestone

- Bulk campaign creation (templates, segmentation, scheduling) — deferred past this 2-day window.
- Docs site content and marketing copywriting — stubs only.
- Any backend logic, MTN integration, or queueing (belongs in `sendrplus-api`).

### Exit Criteria (gate to close Day 2 / milestone)

- [ ] A developer can complete, end-to-end against staging `sendrplus-api`: sign up/log in → top up wallet via Paystack (min GHS 1) → generate an API key → submit a sender ID → view a message log entry with delivery status. **Blocked** — no live `sendrplus-api` to run this against. Every step is implemented and was exercised against a mocked API (see below) with the real UI, real request/response wiring, and real client-side validation — just not a real backend.
- [ ] Wallet top-up reflects an updated balance without a manual page refresh workaround (real data, not mocked). Implemented (`refetch()` on both balance and transaction queries after `verifyTopup` resolves) and confirmed against a mocked response — **unverified against a real Paystack transaction or a real backend.**
- [ ] API key list/create/revoke round-trips against the live API (a revoked key stops showing as active). Implemented and confirmed against a mock (create → one-time secret reveal → list refresh; revoke → row flips to "Revoked") — **unverified against the live API.**
- [x] Sender ID status view reflects actual pending/approved/rejected state from the API, with no hardcoded SLA copy. The "no hardcoded SLA" part is a frontend-only guarantee and is genuinely done; the "reflects actual state" part is only as good as the mocked data until a real API exists.
- [x] Team management UI is reachable and functional for business accounts, and hidden/gated for individual accounts. This is pure client-side account-type logic — fully verifiable without a live API, and confirmed via the smoke test in both directions.
- [ ] Dispute-flagging action submits to the manual-review path and confirms submission in the UI — no client-side resolution logic. UI flow and copy are done (confirmed: no resolution status is fabricated, only "submitted"); **the endpoint itself is unconfirmed** — see `lib/types.ts`'s note on `Dispute` having no backing schema in the API PRD at all.
- [x] All `(dashboard)` routes pass a manual responsive smoke test (mobile + desktop viewport) with no layout breakage or console errors. Actually run via headless Chromium at 1440×900 and 390×844 with a mocked API — this caught and led to fixing two real bugs (a flexbox `min-width` issue that let the whole page scroll horizontally on mobile instead of just the table, and a squeezed page-header layout), not just a visual pass.
- [ ] Vercel preview deployment is live, pointed at `api-staging.sendrplus.com`, and reachable by a stakeholder without local setup. **Deferred by decision** — see Tasks above.

---

## Success Criteria

- A developer can sign up/log in, top up their wallet via Paystack, generate an API key, submit a sender ID, and view message logs — all against a real (staging) `sendrplus-api`.
- No Go code, business logic, or direct database access exists in this repo.
- Any requirement not explicitly covered by the CLAUDE.md context was flagged as an open question rather than assumed.
