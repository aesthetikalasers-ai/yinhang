# 瑞穗银行 · Mizuho Bank Wealth Management

瑞穗银行（Mizuho Bank）财富管理平台:安全优先、单一运营主体的私行与财富管理信息系统。

## Status
Foundation build in progress. Architecture, data-model, API/security, and experience specifications are committed. A Next.js 15 application shell and populated Client/Admin interfaces are now present, covering profile, client servicing, KYC, portfolio oversight, products, reports, documents, audit, and system settings. Authentication, database connectivity, protected APIs, and production operations are not implemented. This repository is public temporarily by owner decision. Never commit secrets, real client data, identity documents, production exports, private keys, or environment files.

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
- `/` — product landing page
- `/client` — client portal overview
- `/client/[section]` — profile, accounts, portfolio, holdings, transactions, documents, statements, notifications, messages, settings
- `/admin` — operator workspace overview
- `/admin/[section]` — client directory, KYC & risk, portfolios, product catalogue, reports, documents, audit, system settings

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
