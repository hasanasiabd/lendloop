# LendLoop — a neighborhood tool-lending board

> **Borrow what you need. Lend what you don't.**

**Live demo:** https://lendloop-plum.vercel.app/

**Repository:** https://github.com/hasanasiabd/lendloop

LendLoop is a take-home assignment app: neighbors list tools they are
willing to lend, request to borrow from each other, and receive automated
notifications and reminders handled by n8n.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 · Clerk
(auth) · Convex (data + backend logic) · n8n (workflow automation).

## Try it

Open the [live demo](https://lendloop-plum.vercel.app/) — the public
page works without signing in. Sign up (email or Google via Clerk) to
lend and borrow, then use **Dashboard → Load sample tools** to seed six
example listings.

## Features

**Public page** (`/`)

- Fictional company name "LendLoop" + tagline.
- Read-only list of available tools — **name and category only**, no owner
  details (enforced in the Convex query, not just hidden in the UI).
- "Sign in to lend or borrow" button wired to Clerk.

**Authenticated experience** (`/dashboard`)

- List a tool: name, category (power tools / garden / kitchen / camping /
  other), condition, short description.
- Request to borrow a tool for a date range.
- Approve / decline requests on your own tools.
- Mark a loan as returned.
- Views: all tools (filterable by category, with availability status),
  "My listings", "My requests", "Incoming requests", "My loans".
- "Load sample tools" seeds six example listings for the signed-in user.

**Roles & rules (enforced in Convex functions, not only in the UI)**

- `user` — create / edit / delete only their own listings; act only on
  requests involving their own tools or their own borrowing.
- `admin` — remove any listing, view all loans, mark a lender as a
  "Trusted Lender".

**Automation with n8n** (see `n8n-workflows/`)

1. **Request notification** — when a borrow request is created or changes
   status, Convex POSTs a signed event to an n8n Webhook; the workflow
   verifies the signature and logs a mock notification.
2. **Overdue reminders** — a daily scheduled workflow fetches overdue loans
   from a Convex HTTP endpoint, sends a reminder per borrower, and writes
   the reminder status back to Convex.
3. **Error workflow** — attached to both workflows so failures are logged
   and visible instead of silent.

**Bonus:** each loan card shows recent automation activity, e.g.
"Overdue reminder sent for … · 2d ago".

## Project structure

```
app/                    Next.js App Router pages
  page.tsx              Public page (available tools)
  dashboard/page.tsx    Authenticated dashboard (all views + admin panel)
  sign-in/ sign-up/     Clerk auth pages
  icon.svg              LendLoop loop-arrow icon (favicon + header)
  providers.tsx         Clerk + Convex providers (graceful without keys)
components/             AuthButtons, SyncProfile (creates Convex profile)
convex/
  schema.ts             users / tools / requests / loans / automationEvents
  tools.ts              Public + authenticated tool queries/mutations
  requests.ts           Borrow requests: create/approve/decline/return
  loans.ts              Loan lists + recent automation activity
  users.ts              Profiles, admin role + Trusted Lender controls
  automation.ts         Signed Convex -> n8n notify action + helpers
  http.ts               Signed n8n -> Convex endpoints (overdue, ack)
  seed.ts               Sample tools for the signed-in user
  _generated/           Convex generated types (hand-written: codegen needs
                        a live deployment; run `npx convex dev` to regenerate)
lib/constants.ts        Categories, conditions, date helpers
n8n-workflows/          Exported n8n workflow JSON (import into n8n)
docker-compose.yml      Local n8n (http://localhost:5678)
.env.example            Every variable, no real values
```

## Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create free accounts and add keys

You need three free accounts. Nothing here creates them for you.

**Clerk** — https://dashboard.clerk.com

1. Create an application (any name, e.g. "LendLoop").
2. Dashboard → **API Keys** → copy the Publishable key and Secret key.

**Convex** — https://dashboard.convex.dev

1. Create a project (any name, e.g. "lendloop").
2. Run `npx convex dev` once and follow the prompts — this links the
   project, generates real `_generated/` types, and deploys the functions.
   It also writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` into
   `.env.local`.
3. Connect Clerk to Convex so Convex accepts Clerk JWTs. There is no
   "Add Provider" button for this in the Convex dashboard — it is done
   with code plus one command (see the Convex + Clerk docs):
   a. In the Clerk dashboard, activate the **Convex integration**
      (Integrations → Convex). This creates the "convex" JWT template.
   b. Set your Clerk Frontend API URL as an env var on the deployment
      (run in the project folder — use your own URL from Clerk
      Dashboard → API Keys → "Frontend API URL", looks like
      `https://<something>.clerk.accounts.dev`):
      `npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-frontend-api-url>`
   c. The repo already contains `convex/convex.config.ts` (declares the
      env var) and `convex/auth.config.ts` (validates Clerk tokens
      against it). With `npx convex dev` running, it picks these up and
      deploys the auth config automatically. Without this step,
      signed-in users get "Not signed in" errors from Convex.

**n8n** — local Docker (free) or https://cloud.n8n.io (free trial)

- Local: see step 4 below.

### 3. Environment variables

```bash
cp .env.example .env.local
```

Fill in:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk Dashboard → API Keys |
| `CLERK_SECRET_KEY` | Clerk Dashboard → API Keys |
| `NEXT_PUBLIC_CONVEX_URL` | `npx convex dev` output / Convex Dashboard → Settings |
| `CONVEX_DEPLOYMENT` | Written by `npx convex dev` |
| `N8N_REQUEST_WEBHOOK_URL` | n8n → request-notification workflow → Production URL |
| `N8N_WEBHOOK_SECRET` | Generate: `openssl rand -hex 32` (same value in `.env.local` and n8n) |
| `CONVEX_SITE_URL` | Same as `NEXT_PUBLIC_CONVEX_URL` (e.g. `https://<deployment>.convex.site`) |
| `N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD` | Pick your own values for local n8n login |

Two things that catch people out:

- `N8N_REQUEST_WEBHOOK_URL` and `N8N_WEBHOOK_SECRET` are read by the
  **Convex cloud** (the notify action runs there), so they must be set as
  **Convex deployment env vars**, not just in `.env.local`:
  ```bash
  npx convex env set N8N_REQUEST_WEBHOOK_URL https://<your-n8n>/webhook/lendloop/request-event
  npx convex env set N8N_WEBHOOK_SECRET <your-secret>
  ```
- Convex cloud cannot reach `http://localhost:5678`. For local testing,
  expose n8n with a public tunnel (e.g. ngrok) and use that URL for
  `N8N_REQUEST_WEBHOOK_URL`.

### 4. n8n (local Docker)

```bash
docker compose up -d
```

Then open http://localhost:5678 and log in with the basic-auth values
from `.env.local`. Import the workflows:

1. **Workflows → Import from File** → `n8n-workflows/error-workflow.json`
   → note its workflow ID.
2. Import `n8n-workflows/request-notification.json` and
   `n8n-workflows/overdue-reminders.json`.
3. In each of the two workflows, open **Settings** and set **Error
   workflow** to the imported error workflow (the JSON files carry a
   placeholder ID, `lendloop-error-workflow` — replace it with the real
   one after import).
4. Set the n8n environment variables `N8N_WEBHOOK_SECRET` and
   `CONVEX_SITE_URL` (Workflows use `{{ $env.N8N_WEBHOOK_SECRET }}` and
   `{{ $env.CONVEX_SITE_URL }}` — for Docker they come from `.env.local`
   via `docker-compose.yml`; for n8n Cloud set them under
   Settings → Variables).
5. Activate all three workflows. Copy the **Production URL** of the
   request-notification Webhook node into `N8N_REQUEST_WEBHOOK_URL` in
   `.env.local` and restart the Next.js dev server.

### 5. Run the app

```bash
npm run dev
```

Open http://localhost:3000. The public page works without sign-in. Sign
up, then use **Dashboard → Load sample tools** to seed six listings.

### 6. Make yourself an admin (optional)

Admins can remove any listing, view all loans, and mark Trusted Lenders.
Promote your own account from the Convex CLI (run once, after signing in
in the app so your profile exists):

```bash
npx convex run users:setRole '{"clerkId": "user_...", "role": "admin"}'
```

Your Clerk user id is visible in the Clerk Dashboard → Users, or in the
Convex Dashboard → Data → `users` table (`clerkId` field). You can also
change the `role` field directly in that table.

## Deployment

The live demo runs on Vercel: https://lendloop-plum.vercel.app/

To deploy your own copy:

1. Push this repo to GitHub and import it in Vercel.
2. Set the same environment variables as in `.env.example` in
   Vercel → Project → Settings → Environment Variables.
3. `N8N_REQUEST_WEBHOOK_URL` must be a **public URL** (your n8n Cloud
   webhook, or a tunnel URL) — never `localhost`, Vercel cannot reach it.
4. `N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD` are not needed on
   Vercel (they only protect the local Docker n8n).
5. Every push to `main` redeploys automatically.

## Architecture

```
Browser ── Next.js (App Router, Tailwind)
   │  Clerk (sign-in, JWT) ──► Convex (auth via Clerk issuer)
   │  Convex queries/mutations (RBAC enforced server-side)
   │
   │  Convex action ──HMAC-signed POST──► n8n Webhook
   │        (request created / approved / declined / returned)
   │
   └── n8n Schedule (daily 09:00) ──HMAC-signed GET──► Convex HTTP
            /api/n8n/overdue
        ──HMAC-signed POST──► Convex HTTP /api/n8n/reminder-ack
            (idempotent by reminderKey)
```

**Convex functions** (`convex/`): queries are read-only views; mutations
own all state changes and re-check ownership/role on every call — the UI
hides buttons it should not show, but the server is the authority.
Status changes schedule `internal.automation.notifyRequestEvent`, which
POSTs the signed event to n8n and logs success or failure as an
`automationEvents` record.

**n8n workflows** (`n8n-workflows/`): webhook + schedule trigger, HMAC
verification in Code nodes, mock notification steps (no real email/SMS
provider is wired — swap the MockNotify node for an Email/Slack node to
go live), idempotent write-backs, and a shared error workflow.

## Security & data-minimization decisions

- **RBAC in Convex, not the UI.** Every mutation checks the caller's
  profile and role (`convex/lib/helpers.ts`: `requireProfile`,
  `requireAdmin`). A crafted request from a non-owner is rejected by the
  server even if the UI is bypassed.
- **Public data is minimal by construction.** `tools.listAvailable`
  returns only `{ name, category }` — owner ids, descriptions, and
  conditions never leave the server on the public page.
- **HMAC-signed webhooks both ways.** Convex signs its POST to n8n and
  n8n signs its calls to Convex (`x-lendloop-signature`, SHA-256 HMAC
  over the raw body, or the empty string for the GET). Unsigned or
  wrongly signed requests get `401`. Secrets live in environment
  variables / n8n credentials only — never in code or exported JSON.
- **Idempotent write-backs.** The reminder ack carries
  `reminderKey = "reminder-<loanId>-<YYYY-MM-DD>"`; Convex records a
  key once and returns `{ duplicate: true }` on retry, so a retried
  workflow never creates a second reminder record.
- **Failures are visible.** A failed n8n call is logged as an
  `automationEvents` record (`notification_failed` /
  `notification_skipped`), the n8n error workflow logs failures, and
  the overdue workflow's HTTP nodes retry on failure. Nothing fails
  silently.
- **No secrets in the repo.** `.env.local` is git-ignored; `.env.example`
  contains placeholders only. The Convex `users` table stores only Clerk
  ids plus the display name/email Clerk already provides.
- **n8n payloads carry no PII.** Notification payloads contain only
  request/tool ids, tool name, status, and timestamps — no emails or
  names. The overdue endpoint returns the same minimal shape.
- **Admin promotion is out-of-band.** `users.setRole` is an internal
  mutation, callable only from the Convex CLI/dashboard — the app has no
  UI path to self-promote.

## What would change for production

- **Auth hardening:** enforce Clerk production keys, short-lived sessions,
  and webhook signature verification on any Clerk webhooks; add rate
  limiting on the public Convex HTTP endpoints (e.g. per-IP limits and
  replay protection with a timestamp + nonce in the signed payload).
- **Real notifications:** replace the mock notification nodes with a real
  provider (email via Resend/SendGrid or Slack), store per-user
  notification preferences, and honor opt-outs.
- **Secrets management:** move `N8N_WEBHOOK_SECRET` and Clerk/Convex keys
  into the deployment platform's secret store (Vercel env vars, Convex
  dashboard env vars); rotate the webhook secret on a schedule.
- **Data & privacy:** add a data-retention policy (delete returned loans
  and old automation events), per-user data export/delete, and audit
  logging for admin actions (listing removals, Trusted Lender changes).
- **Reliability:** run n8n in queue mode with a worker + Postgres
  instead of the default SQLite, enable Convex scheduled functions as a
  fallback for overdue reminders, and add monitoring (Sentry) and
  end-to-end tests for the borrow/approve/return flows.

## Scripts

```bash
npm run dev     # development server (Turbopack)
npm run build   # production build (passes with no keys set)
npm run start   # serve the production build
npm run lint    # eslint
```

## License

MIT — see [LICENSE](LICENSE).
