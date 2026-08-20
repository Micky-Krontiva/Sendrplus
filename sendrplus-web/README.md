# sendrplus-web

Developer dashboard and marketing site for SendrPlus. This repo is a **client of `sendrplus-api`
only** — no SMS-sending, MTN, or queueing logic lives here. See
[`sendrplus-web-CLAUDE.md`](../sendrplus-web-CLAUDE.md) for full product/architecture context,
[`sendrplus-web-MILESTONE.md`](../sendrplus-web-MILESTONE.md) for the delivery plan this build
follows, and [`sendrplus-api-CLAUDE.md`](../sendrplus-api-CLAUDE.md) for the backend's own PRD
(kept here as reference only — `sendrplus-api` is built as a fully separate project/repo).

## Getting started

```bash
npm install
cp .env.example .env.local   # already done for local dev; edit if your API runs elsewhere
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No Go toolchain, Docker, or the
`sendrplus-api` repo is required to work on the UI — see the "No live API yet" section below for
what does and doesn't work without a running backend.

**To see the dashboard actually populated** (not just error/empty states), `.env.local` ships
with `NEXT_PUBLIC_MOCK_API=true` — log in at `/login` with **any email and password** and you'll
land in a fully working dashboard backed by in-memory fixture data (`lib/mock-api.ts`). Every
list, create, revoke, invite, and dispute action works and persists for the session (resets on
reload). This is a dev convenience only — flip it to `false` once `sendrplus-api` exists, and
nothing else in the app needs to change (it plugs in at `lib/api-client.ts#apiFetch`, so every
page is unaware it's there). The one thing mock mode can't fake is the wallet top-up's Paystack
popup — that still needs a real `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` regardless.

## Environment variables

See `.env.example`.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of `sendrplus-api`. `http://localhost:8080` in dev, `https://api-staging.sendrplus.com` in staging, `https://api.sendrplus.com` in prod. |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Paystack public key for the wallet top-up flow. Get a test key from the [Paystack dashboard](https://dashboard.paystack.com/#/settings/developer). Without it, the Top Up modal shows a clear "not configured" message instead of silently failing. |

Both are `NEXT_PUBLIC_*` because this app calls `sendrplus-api` (and Paystack's client-side
checkout) directly from the browser (sendrplus-web-CLAUDE.md §4) — there's no server-side secret
to protect for these two.

## No live API yet

There's no running `sendrplus-api` instance wired up yet, so:

- Login/signup, and every `(dashboard)` data fetch, will hit `NEXT_PUBLIC_API_URL` and fail until
  those endpoints exist — every page has a real loading/error/empty state (not just a happy path),
  so this is visible as an in-UI error, not a crash.
- Everything under `(dashboard)` requires a valid session and will redirect to `/login` without
  one — this is intended (see "Auth" below), not a bug.
- CORS was designed for (see `lib/api-client.ts`) but not confirmed end-to-end since there's
  nothing to point it at yet. It should need only `Access-Control-Allow-Origin` for this app's
  origin, since auth here is a bearer token, not a cookie.
- Every dashboard page and interaction (create/revoke a key, submit a sender ID, flag a dispute,
  invite a team member, the wallet top-up modal) has been exercised against a **mocked** API in a
  real headless browser, at both desktop and mobile viewports, with zero console errors — see the
  Day 2 section of `sendrplus-web-MILESTONE.md`. That's real UI/interaction coverage, but it is not
  the same as having verified the actual `sendrplus-api` contract.

## Project structure

Follows sendrplus-web-CLAUDE.md §6:

```
app/
├── (marketing)/     # public site — landing, pricing, docs (route stubs)
├── (auth)/          # login, signup — not in the original folder spec, added because
│                    # Day 1 needs somewhere for these to live (see Open questions)
├── (dashboard)/     # messages, wallet, sender-ids, campaigns, team, api-keys, settings — all live
└── layout.tsx
components/
├── ui/              # generic primitives: Button, Input, Select, Textarea, Card, Badge, Modal, Spinner
├── nav/             # marketing header/footer, dashboard sidebar (+ mobile drawer)/topbar
├── data-state.tsx   # LoadingState / ErrorState / EmptyState — used by every list page
├── status-badge.tsx # maps API status enums to Badge colors
└── ...
lib/
├── api-client.ts    # typed fetch wrapper — base URL, auth header, error shape. The ONLY place
│                    # HTTP calls to sendrplus-api are made from.
├── auth.ts          # login/signup/logout calls
├── auth-context.tsx # React context exposing the current account + auth status
├── use-api.ts       # small fetch-on-mount hook (loading/error/refetch) used by every list page
├── wallet.ts, api-keys.ts, sender-ids.ts, messages.ts, team.ts, account.ts
│                    # domain-specific wrappers around api-client.ts, one per dashboard section
├── paystack.ts      # loads Paystack's inline checkout script, opens the popup
├── format.ts        # date/currency formatting helpers
├── session.ts        # token storage (see Open questions)
└── types.ts         # Account/TeamMember/etc. shapes mirrored from the API
```

## Auth

- **Token storage: localStorage bearer token**, sent as `Authorization: Bearer <token>` — not an
  httpOnly cookie. This was flagged as an open question in the milestone doc and had to be
  decided one way to get a working app; it was **not** confirmed with the backend team. See the
  comment in `lib/session.ts` before treating this as final — swap that one file if the backend
  team wants to issue a cookie instead.
- Dashboard routes are guarded client-side by `app/(dashboard)/layout.tsx` reading auth status
  from `lib/auth-context.tsx` and redirecting to `/login` if there's no session. This is
  client-side only (consistent with a localStorage token, which isn't visible to middleware/edge
  code) — it's a UX guard, not a security boundary; real authorization still has to happen on
  `sendrplus-api`.
- The account model (`lib/types.ts`) mirrors sendrplus-web-CLAUDE.md §7: a shared `Account` type
  discriminated by `type: "individual" | "business"`, with `TeamRole` for business accounts
  (owner/admin/developer/billing). The `Team` nav item and page are gated to business accounts.

## Open questions (not decided silently — flagging per the milestone doc)

- **OpenAPI spec**: none was available from `sendrplus-api` at scaffold time. `lib/api-client.ts`
  and `lib/types.ts` are hand-typed best guesses (endpoint paths like `/v1/auth/login` and
  response/error shapes) and need reconciling against the real API — don't trust them blindly.
- **Dashboard auth mechanism is entirely unspecified.** Having since read the full
  `sendrplus-api-CLAUDE.md` backend PRD: it describes `api_keys` for programmatic/server-to-server
  access, but never describes how a *human* logs into this dashboard — no login/session/JWT
  endpoint appears anywhere in that doc. `/v1/auth/login`, `/v1/auth/signup`, `/v1/accounts/me`
  remain guesses; this needs an explicit answer from the backend team, not an inference.
- **`users` vs. `accounts` ambiguity.** The API PRD's `team_members` table has a `user_id` fk, but
  no `users` table is described in its data model section. That implies login identity
  (email/password) may live on a separate `users` entity distinct from `accounts` — i.e. a user
  could belong to more than one account. `lib/types.ts` currently puts `email`/`name` directly on
  `Account` (the simpler shape), which may not match reality. Flagged in `lib/types.ts`.
- **KYC is a list of submissions, not a status field.** The backend models `kyc_submissions`
  (one row per document submitted, `pending|approved|rejected`) rather than a single status on
  the account. `lib/types.ts` has a separate `KycSubmission` type now instead of an
  `Account.kycStatus` field — reconcile once `/v1/accounts/me` (or wherever KYC state surfaces)
  is confirmed.
- **Message log may never get a real phone number.** `messages_metadata` deliberately stores only
  `phone_number_hash` — the backend PRD calls out PII discipline (encrypt at rest, "never log raw
  phone numbers") as a hard requirement. It's unconfirmed whether the message log endpoint returns
  a masked number, or nothing recipient-identifying at all. Don't assume `MessageLogEntry.to` is a
  full raw number when wiring up Day 2.
- **API key fields**: the backend schema has `environment: sandbox|live` and `rate_limit_tier` on
  `api_keys`. Added `environment` to `ApiKey` in `lib/types.ts`; `rate_limit_tier` isn't surfaced
  yet since nothing in Day 1 needs it, but the API Keys page (Day 2) should probably show it.
- **Session storage (cookie vs. localStorage)**: implemented as localStorage bearer token for
  Day 1 to have a working app; not confirmed with the backend team. See "Auth" above.
- **Auth screen routing**: `sendrplus-web-CLAUDE.md` §6 doesn't specify where login/signup live.
  Added an `(auth)` route group (`/login`, `/signup`) since the folder structure it does specify
  has no obvious home for them.
- **Post-login landing route**: there's no dashboard "home" in the specified folder structure
  (route groups mean `(dashboard)` has no root path of its own). Login/signup redirect to
  `/messages` as a reasonable default — revisit if product wants a dedicated overview page.

## Wallet top-up (Paystack)

`app/(dashboard)/wallet/page.tsx` uses Paystack's client-side inline checkout
(`lib/paystack.ts`), per sendrplus-web-CLAUDE.md §8 ("use Paystack's client-side SDK/redirect
flow... not reimplement payment logic"):

1. User enters an amount (min GHS 1) and clicks "Pay with Paystack".
2. `lib/paystack.ts` loads Paystack's `inline.js` and opens their popup — this app never touches
   card/mobile-money details directly.
3. On success, the popup returns a `reference`, which is sent to `lib/wallet.ts#verifyTopup`
   (assumed to be `POST /v1/wallet/topups/verify`) so the balance credit is confirmed **server-side
   against Paystack's secret key**, not trusted from the client. This endpoint is unconfirmed —
   see Open Questions.
4. Balance and transaction history refetch on success.

If `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` isn't set, the modal shows that plainly instead of trying
(and failing) to open a popup with an empty key.

## What's stubbed vs. wired up

- **Fully wired to `sendrplus-api`** (per the assumed contract — see Open Questions): auth,
  wallet balance/top-up/transactions, API keys (list/create/revoke), sender IDs (list/submit),
  messages (list, dispute-flagging), team (list/invite/role-change/remove), settings.
- **Intentionally still a stub**: `campaigns/` (explicitly out of scope for this 2-day milestone —
  bulk campaign creation is a separate, larger effort), and the marketing `pricing`/`docs` pages
  (no invented pricing figures or docs copy).
- **Deferred by explicit decision, not forgotten**: the Vercel preview deployment. Holding off
  until `sendrplus-api` exists — there's no `api-staging.sendrplus.com` to point a staging
  deployment at yet.
