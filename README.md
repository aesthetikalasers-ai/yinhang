# 瑞穗银行 · Mizuho Bank Wealth Management

瑞穗银行（Mizuho Bank）财富管理平台:安全优先、单一运营主体的私行与财富管理信息系统。

## Status
Working application. Registration, sign-in, session handling, per-client accounts/positions and an operator console are implemented and exercised end to end. Persistence switches at runtime: when `DATABASE_URL` holds a real `postgres(ql)://` string every store runs against PostgreSQL through Prisma, otherwise the same interfaces are served from the JSON files under `.data/` (git-ignored) — `users.json`, `ledger.json`, `operators.json`. Run `npm run db:check` to see which backend is active. This repository is public temporarily by owner decision. Never commit secrets, real client data, identity documents, production exports, private keys, or environment files.

## Product model
- One human operator: SUPER_ADMIN
- End users: CLIENT
- No relationship-manager, adviser, or compliance-officer roles
- Modular monolith; no microservices
- Target scale: up to 1,000 clients, low concurrency

## Planned stack
Next.js 15 App Router, React, strict TypeScript, Tailwind CSS, shadcn/ui, TanStack Table, Recharts, React Hook Form, Zod, Next.js Route Handlers and Server Actions, Prisma, PostgreSQL, Auth.js, MFA, private Supabase Storage, Vercel.

## Architecture and database design
- docs/01-architecture.md — system architecture, module boundaries, page map, RBAC
- docs/01-domain-er.md — conceptual domain ER model
- docs/01-rbac.md — role permission matrix and enforcement contract
- prisma/schema.prisma — initial relational schema
- prisma/seed.ts — idempotent two-role permission catalogue seed (does not create an admin)
- docs/02-data-dictionary.md — table catalogue and data semantics
- docs/02-indexing-migrations.md — indexes, PostgreSQL constraints, and migration controls

## Application foundation

The Next.js 15 App Router application lives under `src/app`, with a shared shell in `src/components/app-shell.tsx`.
- `/` - client sign-in (and registration entry point)
- `/register` - client self-registration
- `/client` - client portal overview
- `/client/accounts` - accounts, opening and funding
- `/client/holdings` - positions and order entry
- `/client/portfolio` - allocation and performance
- `/client/transactions` | `/client/statements` | `/client/documents` - registers
- `/client/notifications` | `/client/messages` | `/client/settings` | `/client/profile`
- `/admin/login` - operator sign-in (separate cookie and signing key)
- `/admin` - operator console: client list, freeze/unfreeze with a reason, broadcast notice
- `/admin/clients/[id]` - client record: edit identity/contact/KYC fields, credit or debit an account, send a notice to that client, freeze or restore access, review accounts and activity

Operator notices are stored per client (`app_notifications`) and shown as a blocking dialog on the client's next request — the portal content is not rendered until the notice is acknowledged, the same way a frozen account is handled.

Responsive presentation:
- Desktop keeps the full navigation rail, multi-column dashboard layouts, and wide data-table structure.
- Tablet uses a compact icon rail and reflows workspace grids to preserve usable content width.
- Mobile uses a dedicated top bar and fixed primary navigation with a secondary More menu; it is not a compressed desktop layout.
- Empty tables collapse into readable field summaries on phones; full table headers remain available on larger screens.
- Narrow layouts are specifically tuned down to 320 CSS pixels, with horizontal scrolling limited to data regions where a full table is needed.
- Reduced-motion preferences and keyboard focus visibility are respected; keyboard users can skip repeated navigation, and the mobile More menu manages focus, Escape dismissal, and Tab navigation.
- Mobile module summaries use a two-column card layout with the final summary spanning the full row; supporting text contrast is tuned for legibility.

Visual system:
- Colour tokens (`--ink`, `--muted`, `--canvas`, `--line`, `--forest`, `--gold`) are defined in `src/app/globals.css` and mirrored in `tailwind.config.ts`.
- The interface is intentionally light-only: a warm off-white canvas, white panels, deep forest-green accents, and a gold secondary. `color-scheme: light` is declared so native controls and scrollbars match, and no dark variant is shipped.
- Breadcrumbs (`src/components/breadcrumb.tsx`) mark the path from the portal root to the current module.
- Status badges (`.status-active`, `.status-pending`, `.status-inactive`) express connection and review state.
- Charts are dependency-free inline SVG: `AreaChart`, `DonutChart`, `Sparkline` and `WeightBar` in `src/components/charts.tsx`.
- Table cells use `.cell-primary` / `.cell-muted` to separate identifiers from supporting text, with row hover feedback.

The interface is populated from a reference dataset so it can be reviewed at realistic density: portfolio values, positions, transactions, statements, client records and audit events. This data is defined in `src/lib/client-data.ts` and `src/lib/operator-data.ts`. All values are synthetic and must never be replaced with real client information.

The routes remain public and are not authenticated or authorized. No database, ledger, market feed or storage service is connected, and search, filtering, export, review and configuration controls do not perform operations. These pages must not be treated as operational banking pages. Authentication and server-side authorization must be implemented before any real data or protected action is added, and the reference dataset must be removed at that point.

Local development:
1. Install Node.js 20.9+ and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env` (or create `.env`) and set `DATABASE_URL`. A placeholder value is sufficient; no database is connected.
   Example: `DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/private_bank"`
4. Run `npm run dev`.
5. Open `http://localhost:3000`.

Available routes:
- `/` — product landing page
- `/client` — client portal overview
- `/client/accounts` — account register with balances
- `/client/portfolio` — valuation history and allocation
- `/client/holdings` — position register
- `/client/transactions` — transaction history
- `/client/documents` — document library
- `/client/statements` — statement archive
- `/client/notifications` — notification centre
- `/client/messages` — secure messaging
- `/client/settings` — preferences and security
- `/client/profile` — identity, contact and relationship details
- `/admin` — operator workspace overview
- `/admin/clients` — client directory
- `/admin/kyc-risk` — KYC and risk review queue
- `/admin/portfolios` — portfolio oversight
- `/admin/products` — product catalogue
- `/admin/reports` — reporting templates
- `/admin/documents` — document oversight
- `/admin/audit` — audit trail
- `/admin/settings` — platform configuration

Legacy `/preview/*` addresses permanently resolve to the routes above.

Quality gates:
- Run `npm run typecheck`, `npm run lint`, and `npm run build` before any production deployment, then complete the security and access-control implementation and tests.
- Stop the dev server before running `npm run build`. Both commands share the `.next` directory, so overlapping runs can leave the dev server returning 500 responses until it is restarted.

## Application and experience specifications
- docs/03-api-auth.md — API conventions, Auth.js, MFA, authorization, audit, and private file access contract
- docs/04-client-admin-experience.md — Client/Admin page structure, UX behavior, responsive rules, and acceptance criteria

## Security baseline
1. Deny by default; authorize every protected operation on the server.
2. A client may access only records linked to their authenticated identity.
3. Never trust client-supplied user IDs, roles, ownership, balances, or approval states.
4. Financial records are append-only or corrected through traceable compensating entries.
5. Sensitive operations are audited with actor, action, target, timestamp, outcome, and correlation ID.
6. Uploaded files are private; issue short-lived signed URLs only after authorization.
7. Secrets and personal data must never be committed.
8. Informational portfolio values must not be represented as bank-held cash or executable trading balances.

## Delivery phases
1. Architecture, modules, page map, RBAC, conceptual ER
2. PostgreSQL model, Prisma schema, constraints, indexes, migrations
3. Auth, MFA, authorization, API contracts, audit and upload services
4. Client and admin modules
5. Deployment, operations, backup, restore, security verification

## Scope boundary
This is a wealth-management information system, not automatically a licensed bank, custodian, broker, payment institution, or source of guaranteed returns. Real-money custody, payment initiation, and trade execution require separately approved regulated integrations and legal review.

## Local commands

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET (32+ characters)
npm run dev                   # http://localhost:3000

npm run typecheck
npm run lint
npm test                      # Vitest: posting rules, tokens, sessions, formatting
npm run test:db               # opt-in: writes tagged probe rows to DATABASE_URL, then removes them
npm run test:e2e              # opt-in: starts the built app and checks cross-client permissions
npm run build

# operator console: create the first staff account
npm run operator:add -- --email ops@example.com --password "change-me-please" --name "Operations Desk"
npm run operator:list

# client account administration
npm run user:list
npm run user:freeze   -- --email client@example.com --reason "KYC review pending"
npm run user:unfreeze -- --email client@example.com

# database readiness
npm run db:check

# ledger integrity (accounts vs postings, balanced entries)
npm run ledger:reconcile

# approvals expiry/reminders + monthly statements + retention (needs a running app)
npm run maintenance:run
```

Data lives in `.data/` and is git-ignored. Deleting that directory resets every account.

## Connecting Supabase (PostgreSQL)

Shortest path — you only need the database password:

```bash
npm run db:setup -- --password "<database password>"
```

The script locates the pooler host that owns the project, derives the pooled (6543) and
direct (5432) URLs, verifies the login, and only then writes `.env`. Follow with `npm run db:migrate`.

With a full URI instead (Dashboard -> Connect -> URI):

```bash
npm run db:setup -- --url "postgresql://postgres.<ref>:<password>@aws-2-us-east-1.pooler.supabase.com:5432/postgres"
```

Manual equivalent:

1. Create a project at supabase.com, then open **Project Settings -> Database**.
2. Copy the two connection strings:
   - **Connection pooling** (port `6543`) -> `DATABASE_URL`. Append `?pgbouncer=true`.
   - **Direct connection** (port `5432`) -> `DIRECT_URL`. Migrations need this; the pooler cannot run DDL.
3. Put them in `.env`:

   ```bash
   DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
   ```

   The app queries through `DATABASE_URL` (transaction pooler, port 6543). pgbouncer
   pins a backend for the duration of a transaction, and with `pgbouncer=true` Prisma
   stops using prepared statements, so the ledger's interactive transactions work on
   the pooler. `DIRECT_URL` is used only by `prisma migrate` (the pooler cannot run
   DDL) and as a fallback when no pooled URL is configured.

   Do not point the runtime at the session pooler (port 5432) on a serverless host:
   each instance holds its own connections, the session pool fills up, and the next
   connection attempt fails with `P1001 Can't reach database server`.

4. Verify the connection: `npm run db:check`
5. Apply the schema: `npm run db:migrate` (or `npx prisma migrate dev --name init_core` on a fresh database)
6. Create the first operator: `npm run operator:add -- --email ops@example.com --password "..." --name "Operations Desk"`
7. Restart the app: `npm run build && npm start`

With `DATABASE_URL` set, every store switches to PostgreSQL automatically — no code change is
required. The JSON files under `.data/` are ignored in that mode and can be deleted once the data
has been re-keyed.

## Email verification

Registration creates the account, emails a 24-hour single-use verification link, and **does not sign
the client in**. Sign-in answers "verify your email address" until the link is consumed; `/verify-email`
can request a fresh one (rate-limited, and the response never reveals whether an address exists). The
link is stored as a sha256 hash in `app_auth_tokens` with the purpose `EMAIL_VERIFICATION`.

**Operator-created accounts skip this step.** `/admin/clients/new` opens an account on the client's
behalf with an initial password and an optional opening deposit. Because identity was checked in
person, the record is created already verified, so the client can sign in immediately — this is the
fallback when email is unavailable or the client cannot complete self-registration.

Changing a client's email from the console clears `emailVerifiedAt`, so the new address has to be
proven again. Existing accounts were backfilled as verified by the migration.

## Two-factor authentication

Clients and operators both support TOTP.

**Clients:** Settings → Two-factor authentication. The setup screen shows a QR code and the manual
key; confirming a code activates the factor and displays ten single-use recovery codes (shown once).

**Operators:** `/admin/security`. The console is the highest-privilege surface, so the same rules
apply. Once an operator is enrolled, `/admin/login` becomes two steps and `/admin/mfa` verifies the
factor before any operator session exists.

- A code is accepted once per 30-second step (replay guard); recovery codes are single-use.
- Verification attempts are rate-limited (8 per five minutes per address and account).
- Secrets are stored with AES-256-GCM keyed from `AUTH_SECRET`. Rotating `AUTH_SECRET` makes
  existing seeds unreadable and requires a reset.
- Operator and client enrolments live in the same tables but are separated by `subjectType`, so an
  identifier used in both populations never resolves to the wrong factor. Operator ids derived from
  environment variables (`env-…`) are text, not UUIDs.
- Staff can **reset a client's two-factor** from the client page (reason required, audited). An
  operator can disable their own factor from `/admin/security` with password + current code. The
  secret is never displayed to anyone.

Enrolment requires the database backend; without `DATABASE_URL` the portal states that instead of
pretending the factor exists.

## Password reset and email

The sign-in page links to `/forgot-password`. A request always answers the same way; if the
address exists, a single-use token is created (sha256 stored, 45-minute expiry) and a link is
emailed. Consuming the link changes the password, revokes every session, and writes
`auth.password_reset` to the audit log.

Configure a sender with Resend:

```bash
RESEND_API_KEY="re_..."
MAIL_FROM="Private Bank <no-reply@your-domain.example>"
APP_URL="https://portal.your-domain.example"
```

Without a mailer, production refuses to send (an explicit error, never a silent drop); in
development the reset link is printed to the server log and shown on the page. The request is
rate-limited per address (best effort in-process; use a shared counter when running more than one
instance).

## Identity verification (KYC)

Clients use `/client/kyc`:

- upload one identity document (passport, national ID or driving licence) and one proof of
  address (PDF/JPEG/PNG/WebP, 8 MB each);
- submit the file for review; the page shows the status, the documents and the review history;
- after a rejection or an information request, upload replacements and submit again.

Operators review from the client page in the console. Only a file in `UNDER_REVIEW` can be
approved, rejected or sent back for more information; a rejection requires a reason that the
client sees. Every transition writes an `app_kyc_events` row and an audit entry, and the account's
`kycStatus` is the single source of truth for the rest of the portal. A status-change email is sent
to the client in their preferred language (best effort: a mail failure never rolls back a
decision).

Documents never live in Postgres: `storagePath` points at a private object
(`client-documents` bucket) or at `.data/kyc/` in development. Downloads go through
`/api/kyc/documents/:id`, which checks that the caller owns the file (or is an operator) before
issuing a 10-minute signed URL or streaming the local file.

Uploads are content-checked before anything is written: the file signature must match the declared
MIME type, so a renamed executable cannot pass as a PDF. With `CLAMAV_HOST` configured the bytes are
also streamed to ClamAV (`INSTREAM`) and an infected file is refused. Without a scanner the row
records `SKIPPED`; set `KYC_REQUIRE_SCAN=1` to refuse uploads instead of accepting them unscanned.

The review form accepts an optional document expiry. A document past that date is shown as
“已过期”, and an approval that still rests on an expired document is refused with
`KYC_DOCUMENT_EXPIRED` until a replacement is uploaded or a new date is recorded.

KYC requires `DATABASE_URL`; without it the page reports that verification is unavailable instead
of accepting uploads that cannot be recorded.

## Beneficiaries and statements

`/client/beneficiaries` keeps a payee register. A new payee carries a 24-hour cooling period;
the transfer form lists only cooled records as selectable, and the server re-checks the saved
record (the client-number input is not trusted). Adding, removing and using a payee are audited.

`/client/statements` generates a PDF for a closed month. Opening and closing balances are summed
from the client's postings, so a statement is derived from the ledger rather than from today's
balance. The PDF is stored privately (same bucket/local fallback as KYC) and served by
`/api/statements/:id` after an ownership check.

The PDF embeds Noto Sans SC from `@fontsource/noto-sans-sc`, so Chinese, Japanese and Spanish text
render without a system font; `next.config.mjs` includes that file in the output trace. If the font
is missing, the document falls back to Helvetica.

Statements can also be produced on a schedule. `POST /api/internal/maintenance` (Bearer
`CRON_SECRET`, or `HEALTH_TOKEN` as a fallback) generates the previous closed month for every client
with postings, once per period, and emails the client that the statement is ready. It then deletes
archives older than `STATEMENT_RETENTION_MONTHS` (default 24) — file first, row second. Set
`STATEMENT_AUTO=0` to keep the endpoint for approvals and cleanup only. Run it from a scheduler, or
locally with the app running:

```bash
npm run maintenance:run
```

## Dual approval (maker-checker)

**Off by default.** One operator can approve a transfer and post a balance adjustment alone, which is
what a deployment with a single operator seat needs — a second approver can never exist there.

Maker-checker is opt-in: set `DUAL_APPROVAL_THRESHOLD` to a non-zero base-currency amount and the
actions at or above it are routed through `/admin/approvals` again:

- approving a transfer above the threshold creates an approval instead of settling it;
- the requester cannot confirm their own request;
- confirming claims the row (`PENDING -> PROCESSING`), executes the action, then marks it
  `APPROVED`; a failed execution returns it to `PENDING`;
- rejecting a transfer approval also releases the client's hold.

Balance adjustments (上分/下分) stay single-operator even when a transfer threshold is set;
`DUAL_APPROVAL_ADJUSTMENTS=1` opts them into the queue as well. The adjustment path then uses
`approval:<id>` as the ledger idempotency key, so a retry cannot post the same movement twice. The
reference note is optional: an empty one is stored as "Cash deposit" / "Cash withdrawal".

Every step writes an audit entry (`approval.request`, `approval.confirm`, `approval.reject`).

Open approvals expire after `DUAL_APPROVAL_TTL_HOURS` (default 24). Opening the queue runs the
maintenance pass: a stuck `PROCESSING` claim is released after 30 minutes, an expired transfer
approval releases the client's hold, and a single reminder email goes to the other operators after
`DUAL_APPROVAL_REMIND_HOURS` (default 12). `/admin/approvals/history` lists the completed decisions.
The same pass runs from the scheduler endpoint, so approvals still expire on a quiet day.

If an approval is ever stuck because the deployment has only one operator, `scripts/settle-stuck-approval.mjs`
settles it through the same ledger path (with `approval:<id>` as the idempotency key) and records an
explicit `approval.override` audit entry rather than impersonating a second operator:

```bash
node --env-file=.env --import tsx scripts/settle-stuck-approval.mjs \
  --email client@example.com --reason "single operator seat" --dry-run
```

Drop `--dry-run` to execute. The script refuses to act when the client has more than one pending
adjustment, and returns the approval to `PENDING` if the ledger write fails.

## Client event emails

`sendClientEvent` sends best-effort transactional mail in the client's preferred language:

- account frozen (with the reason) and unfrozen;
- payee added (with the end of the cooling period) and removed;
- transfer settled or rejected (with amount and reason);
- monthly statement ready.

A client transfer at or above `LARGE_TRANSFER_ALERT` (default `50000`, `0` disables) also sends the
operators a short “待审批” alert with a link to the queue.

Every call is wrapped: a mail outage is logged and never rolls back the freeze, the transfer or the
statement that has already been committed.

## Permission E2E

`npm run test:e2e` starts the production build on port 3399, creates two clients with real session
rows and signed cookies, then checks the HTTP surface:

- `/api/health` is public and returns only `{ ok }`;
- `/client` redirects without a session and renders with one;
- `/api/support/threads` is operator-only;
- a client cannot read another client's KYC document (403) or statement (404);
- support messages are scoped to the session client even when `clientId` is supplied;
- a client cookie cannot enter `/admin`.

It seeds tagged rows and removes them in `finally`, so it is safe to run against a development
database. CI runs it after `next build` against the PostgreSQL service container.

## Ledger integrity

Money movements write a balanced journal entry (`app_ledger_entries`) and its legs
(`app_postings`) in the same transaction as the balance update:

- **DEBIT** increases a client balance, **CREDIT** decreases it.
- Transfers move between two client accounts; deposits, withdrawals, trades and operator
  adjustments use a named internal leg (`CASH_CLEARING`, `SECURITIES_CLEARING`, `ADJUSTMENTS`,
  `OPENING_BALANCE`) so every entry has two sides.
- Each entry carries an `idempotencyKey` (`txn:<id>` or `transfer:<id>`), so a retried
  operation cannot post the same movement twice.
- Existing balances are carried in as one `OPENING` entry per account by the migration.

Money never passes through binary floating point on its way to a decision. User input is parsed
into integer cents (`src/lib/money.ts`), sums and threshold comparisons run on cents, and only the
rendered amount is converted back; the `Decimal(24,2)` columns receive a fixed two-decimal value.
`0.1 + 0.2` therefore settles as `0.30`, and an amount exactly on the dual-approval threshold is
treated as reaching it.

`npm run ledger:reconcile` verifies the two invariants and exits non-zero when they break:

1. every account's `balance` equals DEBIT minus CREDIT over its postings;
2. every journal entry's debits equal its credits (and every entry has postings).

Run it from a cron job or a deploy gate. The file store (no `DATABASE_URL`) writes balances
directly and has no postings, which the script reports explicitly.

The operational tables are namespaced `app_*` (`app_accounts`, `app_operators`,
`app_bank_accounts`, `app_positions`, `app_transactions`, `app_notifications`). The remaining
models in `prisma/schema.prisma` are the long-term design and are created but currently unused.

### Serverless notes (Vercel)

A serverless deployment mounts the build output read-only and gives each instance its own
`/tmp`, so anything written to disk is lost. Two safeguards are built in:

- **Collections in Postgres.** Support threads, the transfer approval queue, the audit trail,
  per-client controls and the valuation history keep a whole collection in one document. With
  `DATABASE_URL` set they are stored in `app_json_store` (one row per collection). The table is
  created on first write, and `prisma/migrations/20261203120000_app_json_store` creates it for
  `npm run db:migrate` as well.
- **Writable directory fallback.** `DATA_DIR` overrides where files are written; if the working
  directory is read-only, the file stores fall back to the OS temp directory instead of failing.
- **Attachments in object storage.** Message files are uploaded to the private Supabase Storage
  bucket `support-attachments` (created on first use) and only the object path is kept in the
  thread. Readers receive a signed URL valid for one hour. This keeps a thread document small and
  avoids the 4.5 MB request limit that a serverless function applies to an inline upload, which is
  why the per-file cap is 4 MB. Configure `SUPABASE_SECRET_KEY` (and `SUPABASE_URL` when it cannot
  be derived from `DATABASE_URL`); without them attachments stay inline and only work on a
  writable host.

`GET /api/health` reports which of these are active on the running instance, and the operator
console shows the same answer next to the navigation as `数据源 · PostgreSQL` or `数据源 · 临时文件`.

Operator access on a host without a shell: set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (and optionally
`ADMIN_NAME`). The console then authenticates against those values, and the operator identity is
derived from the email, so it resolves on every instance without persisting a seat. The password
is compared at sign-in only — it is never written to the repository or the database.

```bash
# Vercel -> Project -> Settings -> Environment Variables
AUTH_SECRET="<32+ random characters>"
DATABASE_URL="postgresql://...:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://...:5432/postgres"
ADMIN_EMAIL="ops@example.com"
ADMIN_PASSWORD="<long unique password>"
ADMIN_NAME="运营管理员"   # optional
HEALTH_TOKEN="<long random token>"   # optional; unlocks /api/health diagnostics
SUPABASE_SECRET_KEY="sb_secret_..."   # attachments; bucket is created on demand
SUPABASE_URL="https://<project-ref>.supabase.co"   # optional, derived from DATABASE_URL
```
