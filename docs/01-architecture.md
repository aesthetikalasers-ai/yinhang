# 01 — System Architecture and Module Design

## 1. Architecture decisions

| Concern | Decision | Rationale |
|---|---|---|
| Application shape | Modular monolith | Fits one operator, <=1,000 clients, low concurrency |
| Runtime | Next.js 15 App Router | One deployable application for UI and server endpoints |
| Language | TypeScript strict | Safer module boundaries |
| Data access | Prisma + PostgreSQL | Relational integrity, transactions, migrations |
| Authentication | Auth.js | Session lifecycle and identity integration |
| Authorization | Server-side RBAC + ownership policies | UI hiding is never an authorization boundary |
| Files | Private Supabase Storage buckets | Controlled access and expiring signed URLs |
| Hosting | Vercel | Managed application deployment |
| Background work | Durable job/outbox pattern when needed | Avoid unreliable fire-and-forget work |

## 2. Logical system architecture

```mermaid
flowchart TB
  B[Client Browser] --> EDGE[Vercel HTTPS]
  EDGE --> MW[Next.js Middleware - coarse route gate]
  MW --> APP[Next.js App Router]
  APP --> UI[Server and Client Components]
  APP --> RH[Route Handlers]
  APP --> SA[Server Actions]
  UI --> SVC[Application Services]
  RH --> SVC
  SA --> SVC
  SVC --> AUTH[Auth.js Session and MFA State]
  SVC --> POL[RBAC and Ownership Policies]
  SVC --> DOM[Domain Modules]
  DOM --> PR[Prisma]
  PR --> PG[(PostgreSQL)]
  DOM --> FILE[Storage Service]
  FILE --> SB[(Supabase Storage - private buckets)]
  DOM --> OUT[Notification, Report and Audit Services]
  OUT --> MAIL[Email Provider]
  OUT --> AUD[(Audit Log)]
  OUT --> JOB[Outbox / Scheduled Worker]
```

### Trust boundaries
- Browser input is untrusted. Validate all input with Zod on the server.
- Middleware is an early navigation gate, not the final authorization control.
- Application services enforce authentication, role permission, ownership scope, and business invariants.
- Prisma is accessed only from server-only modules. Never expose database credentials or service-role keys to the browser.
- Storage buckets are private. Signed URLs are issued only after server-side authorization.
- External providers receive only the minimum data required.

## 3. Request authorization pipeline

```mermaid
flowchart TD
  R[Incoming request] --> V[Validate session]
  V -->|No session| X[401 / sign-in]
  V -->|Valid| M[Check MFA assurance]
  M -->|Sensitive action, MFA stale| F[Require step-up MFA]
  M -->|Satisfied| P[Check role permission]
  P -->|Denied| D[403]
  P -->|Allowed| O[Check record ownership]
  O -->|Not owned| N[404 or 403 by policy]
  O -->|Allowed| Z[Validate input and domain invariants]
  Z --> A[Execute database transaction]
  A --> L[Write audit event]
  L --> S[Return minimal response]
```

Every server action, route handler, file operation, export, and data service must enforce the relevant checks. Do not rely on layouts, client-side guards, hidden buttons, or middleware alone.

## 4. Module architecture

```mermaid
flowchart LR
  subgraph Identity[Identity and Access]
    I1[Authentication]
    I2[MFA]
    I3[RBAC]
    I4[Sessions and Risk Controls]
  end
  subgraph ClientDomain[Client Domain]
    C1[Client Profile]
    C2[Accounts]
    C3[Documents]
    C4[Notifications and Messages]
  end
  subgraph Wealth[Wealth Domain]
    W1[Products]
    W2[Portfolios]
    W3[Positions and Transactions]
    W4[Valuation and Performance]
    W5[Risk Profiles]
  end
  subgraph Operations[Operations and Governance]
    O1[KYC Workflow]
    O2[Reports and Exports]
    O3[Audit and Activity]
    O4[System Configuration]
  end
  Identity --> ClientDomain
  Identity --> Wealth
  Identity --> Operations
  ClientDomain --> Operations
  Wealth --> Operations
```

### Module ownership and boundaries

| Module | Owns | Must not do |
|---|---|---|
| Identity & Access | Users, credentials, sessions, MFA, roles, permissions | Store portfolio or KYC business data |
| Client Management | Client identity/profile, grouping, admin notes, lifecycle | Decide financial valuation |
| KYC & Risk | Submissions, reviews, evidence references, risk history | Store raw files in public storage or expose admin notes |
| Accounts | Account metadata, status, currency, ownership | Treat an informational record as a real deposit account |
| Products | Catalogue, terms, risk metadata, lifecycle | Promise availability, liquidity, or returns |
| Portfolio | Portfolios, positions, valuation snapshots, performance methodology | Mutate historical transactions to fix errors |
| Transactions | Recorded activity and adjustment/reversal trail | Execute trades or move money without approved integration |
| Documents | Metadata, classification, ownership, storage references | Return permanent public storage URLs |
| Reports | Snapshot-based report generation and export | Silently recalculate inconsistent figures |
| Notifications & Messages | In-app communications and delivery status | Leak another client's messages |
| Audit & Activity | Append-only audit events and operational activity | Allow ordinary UI edits/deletes |
| System | Feature flags, operational settings, retention configuration | Expose secrets through client-readable settings |

## 5. Application route / page map

```text
(auth)/
  signin/
  forgot-password/
  mfa/
  verify-email/

client/
  dashboard/
  profile/
  accounts/
  portfolio/
  holdings/
  transactions/
  documents/
  statements/
  notifications/
  messages/
  settings/

admin/
  dashboard/
  clients/[clientId]/
  kyc/pending/
  kyc/approved/
  kyc/rejected/
  kyc/[recordId]/
  portfolios/[portfolioId]/
  products/
  reports/
  documents/
  audit/
  settings/

api/
  auth/
  clients/
  accounts/
  portfolios/
  products/
  kyc/
  reports/
  uploads/
  notifications/
  audit/
```

This route map is a navigation contract, not a permission model. Each route and underlying operation must independently authorize access.

## 6. Roles and authorization model

Only two business roles exist.

- SUPER_ADMIN: the single designated operator account. Enforce an operational invariant that at most one active SUPER_ADMIN exists. Do not allow self-service role escalation or public registration as SUPER_ADMIN.
- CLIENT: may access only their own profile, accounts, portfolios, positions, transactions, documents, statements, notifications, and messages.

Stable server-side permissions include:
- client.read, client.update, client.list, client.note.manage
- kyc.read, kyc.review, kyc.risk.update
- portfolio.read, portfolio.manage, position.manage
- product.read, product.manage
- report.read, report.export
- document.read, document.upload, document.manage
- notification.send, message.manage
- audit.read, system.configure, user.manage

Role-to-permission mapping is centrally managed. A CLIENT permission never grants cross-client access. Ownership checks remain mandatory after permission checks.

### Sensitive action controls
Require recent MFA (step-up authentication) for credential/MFA changes, role or security-setting changes, KYC decisions, sensitive exports, and financial-record adjustments. Record before/after summaries with secrets and unnecessary personal data redacted.

## 7. Data and financial integrity

- Store money and quantities in exact PostgreSQL numeric/decimal types, never JavaScript floating-point as source of truth.
- Store currency explicitly on every monetary amount.
- Distinguish cash balances, portfolio market value, cost basis, unrealized P/L, realized P/L, and externally sourced valuations.
- Every valuation includes as-of time, currency, source, method, and status.
- Use database transactions for multi-record changes.
- Use idempotency keys for retried mutations and external callbacks.
- Historical financial events are append-only; corrections use reversal/adjustment events.
- Reports reference a consistent valuation snapshot and disclose freshness and methodology.

## 8. Operational and security baseline

- HTTPS only; Secure, HttpOnly, SameSite cookies; rotate sessions after privilege changes.
- Password hashing with a modern adaptive password hash (Argon2id preferred where supported); never reversible encryption.
- Protect MFA enrollment and recovery; one-time recovery codes are hashed at rest.
- CSRF protection for cookie-authenticated mutations and strict origin checks.
- Output encoding, safe React rendering, CSP, security headers, and dependency patching.
- Prisma parameterized queries; no raw SQL string concatenation.
- Rate limits and progressive delay for sign-in, password reset, MFA, and sensitive endpoints.
- Private storage, MIME/size allowlists, malware quarantine/scanning workflow, random object keys, short-lived signed URLs.
- Restrict direct database access; backups are not verified until restore tests pass.
- Never use production client data in preview deployments.

## 9. Deployment topology

One Next.js deployment on Vercel, one managed PostgreSQL database, one Supabase Storage project with private buckets, and an email provider. Keep staging and production isolated with separate databases, buckets, Auth.js secrets, and provider credentials.

## 10. Explicit non-goals until separately approved

- No real-money custody, deposit/withdrawal, payment initiation, or trade execution.
- No automatic investment advice or guaranteed performance claims.
- No assumption that portfolio display equals assets held by this platform.
- No client-to-client visibility.
- No extra staff roles.
