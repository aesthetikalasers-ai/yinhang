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
SUPABASE_SECRET_KEY="sb_secret_..."   # attachments; bucket is created on demand
SUPABASE_URL="https://<project-ref>.supabase.co"   # optional, derived from DATABASE_URL
```
