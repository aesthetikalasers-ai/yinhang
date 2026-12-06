# 03 — API, Authentication, and Authorization Contract

Status: design specification only. No application runtime, database, credentials, or deployed endpoints exist yet.

## 1. Security boundary and non-goals

- This project is independent from BTCBOX. It must never reuse BTCBOX database instances, connection strings, credentials, storage buckets, Auth.js secrets, or deployment environment variables.
- The repository currently has no database. Do not connect Prisma, generate/apply migrations, seed a live database, or deploy until a new isolated Private-bank environment has been provisioned and explicitly approved.
- The initial product is a wealth-management information system. API routes in this phase do not execute trades, move money, initiate payments, custody assets, or represent regulated banking services.
- Middleware is an early navigation gate only. It is not an authorization boundary.
- Every server entry point must authenticate and authorize independently: Route Handlers, Server Actions, file operations, report exports, background jobs, and service methods.

## 2. Request processing contract

Every protected request follows this order:

1. Parse the request and enforce transport/content-size limits.
2. Resolve the Auth.js session on the server.
3. Reject missing, expired, invalid, or revoked sessions.
4. Load the authoritative user and account status from the database.
5. Resolve the active role/permissions from server-side records; never trust role, userId, clientId, or permission claims supplied by the browser.
6. Enforce the resource ownership policy for the target record.
7. For sensitive actions, verify recent MFA step-up and the required assurance level.
8. Validate input with a Zod schema; reject unknown or immutable fields.
9. Execute the use case inside a database transaction where atomicity is required.
10. Write an append-only audit event for security-relevant outcomes.
11. Return a minimal response DTO; never serialize Prisma models directly.

If the database is unavailable, protected financial and client-data endpoints fail closed. They must not silently fall back to mock data or stale authorization decisions.

## 3. Identity and role model

Only two application roles are in scope:

- SUPER_ADMIN: the single human operator account.
- CLIENT: an authenticated end user restricted to their own client record and explicitly shared resources.

Rules:

- Enforce one active SUPER_ADMIN operator seat at the database level.
- Do not expose public registration that can assign SUPER_ADMIN.
- Initial operator provisioning is a separate, one-time, controlled bootstrap procedure after the isolated database exists. It must require an out-of-band bootstrap secret or equivalent deployment-controlled authorization, be disabled after successful use, and create an audit event.
- Client onboarding/invitation is operator-controlled; clients cannot choose their own role or clientId.
- A user's role assignment, active status, and client association are read from authoritative server-side records.
- A CLIENT's effective clientId is derived from the authenticated user-to-client relationship, never from request JSON, query parameters, headers, or route input.

## 4. Auth.js session contract

Planned configuration:

- Auth.js with JWT session strategy.
- Secure, HttpOnly, SameSite cookies; Secure enabled in production.
- Short, explicit session lifetime and controlled renewal policy.
- MFA enrollment and recovery managed server-side.
- No access token, refresh token, MFA seed, recovery code, or session secret in browser-readable storage or application logs.

JWT claims are identity hints, not final authorization facts. A valid signature alone does not prove that a user remains active, that a role is unchanged, or that a session has not been revoked.

Before serving protected data, the application must validate the token's subject and session identifier against authoritative records. The SessionRecord/jti revocation design must be implemented and tested before production use. If the revocation store cannot be checked, sensitive requests fail closed.

Auth.js adapter compatibility must be verified against the pinned Auth.js and Prisma versions before implementation. The existing Prisma models are a domain design and are not yet a certified drop-in Auth.js adapter schema. Do not rename or reshape domain models blindly to satisfy an adapter; use an explicit adapter mapping or a documented custom adapter.

## 5. Authorization policy

Authorization is the intersection of role permission and resource ownership:

- SUPER_ADMIN: may access operator functions permitted by the permission catalogue, subject to MFA step-up and audit requirements.
- CLIENT: may access only their own profile, accounts, portfolios, holdings, transactions, documents, statements, notifications, and conversations in which they are a member.
- CLIENT cannot access client lists, KYC review queues, operator notes, system settings, audit logs, or other clients' records.
- Hiding a button or route in the UI never grants or denies access.
- Every database query for CLIENT data must include the server-derived client scope in the query predicate. Do not fetch broadly and filter in application memory.
- A guessed resource ID must not reveal whether another client's record exists. Return a consistent not-found response for out-of-scope resources where appropriate.

Permission keys should be stable, namespaced strings, for example:
- clients.read, clients.write, clients.invite
- kyc.read, kyc.review
- portfolio.read, portfolio.manage
- products.read, products.manage
- documents.read, documents.upload, documents.delete
- reports.read, reports.export
- audit.read
- system.settings.manage

Permission keys are assigned to roles in seed data, but the server must resolve them from the database and enforce them through shared policy functions. The permission catalogue is not a substitute for ownership checks.

## 6. API conventions

- Base path: /api/v1
- JSON request/response for ordinary application APIs.
- Use ISO 8601 UTC timestamps in API DTOs.
- Use opaque IDs; never expose sequential internal identifiers where avoidable.
- Use cursor pagination for large lists. Bound page size (default 25, maximum 100).
- Validate query parameters, path parameters, request bodies, and response DTOs with Zod.
- Reject unknown write fields and immutable fields such as owner IDs, role, approval state, ledger IDs, and audit metadata.
- Use PATCH for partial updates and explicit command endpoints for state transitions.
- Use optimistic concurrency (version/updatedAt token) for editable records where concurrent changes could overwrite operator work.
- Use Idempotency-Key for retryable create/command operations. Store key, actor, request fingerprint, outcome reference, and expiry; reject key reuse with a different request fingerprint.
- Use consistent error envelopes and never return stack traces, SQL errors, provider secrets, or internal file object keys.

### Standard success envelope

```json
{
  "data": {},
  "meta": {
    "requestId": "opaque-correlation-id"
  }
}
```

### Standard error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": []
  },
  "meta": {
    "requestId": "opaque-correlation-id"
  }
}
```

Do not include confidential field values in validation details. Error messages should not disclose cross-client record existence.

## 7. Initial endpoint catalogue

All paths below are proposed contracts, not deployed endpoints.

### Authentication and account security

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | /api/v1/me | Authenticated | Current user and minimal profile |
| POST | /api/v1/auth/mfa/enroll | Authenticated + recent auth | Begin MFA enrollment |
| POST | /api/v1/auth/mfa/verify | Authenticated | Verify enrollment/challenge |
| POST | /api/v1/auth/mfa/recovery/rotate | SUPER_ADMIN or own user + step-up | Rotate recovery codes |
| POST | /api/v1/auth/session/revoke | Authenticated + step-up | Revoke current session |
| POST | /api/v1/auth/sessions/revoke-all | SUPER_ADMIN + step-up; client self only if enabled | Revoke sessions |

Auth.js owns sign-in/sign-out protocol endpoints. Do not create competing password/session endpoints unless a documented custom provider requires them.

### Client self-service

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | /api/v1/me/profile | CLIENT own record | Read own profile |
| PATCH | /api/v1/me/profile | CLIENT own record | Update allowlisted profile fields |
| GET | /api/v1/me/accounts | CLIENT own record | List own accounts |
| GET | /api/v1/me/portfolio | CLIENT own record | Portfolio summary |
| GET | /api/v1/me/holdings | CLIENT own record | Holdings and valuation snapshot |
| GET | /api/v1/me/transactions | CLIENT own record | Read-only transaction history |
| GET | /api/v1/me/documents | CLIENT own record | List authorized documents |
| GET | /api/v1/me/statements | CLIENT own record | List statements |
| GET | /api/v1/me/notifications | CLIENT own record | List notifications |
| GET | /api/v1/me/conversations | CLIENT membership | List own conversations |
| POST | /api/v1/me/conversations | CLIENT | Create a permitted support conversation |

Client routes derive the client scope from the session relationship. They do not accept clientId as an authority-bearing input.

### Operator administration

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | /api/v1/admin/clients | SUPER_ADMIN + clients.read | Search/list clients |
| POST | /api/v1/admin/clients/invitations | SUPER_ADMIN + clients.invite + step-up | Invite a client |
| GET | /api/v1/admin/clients/:clientId | SUPER_ADMIN + clients.read | Client detail |
| PATCH | /api/v1/admin/clients/:clientId | SUPER_ADMIN + clients.write + step-up | Update allowlisted client fields |
| GET | /api/v1/admin/kyc/records | SUPER_ADMIN + kyc.read | KYC review queue |
| POST | /api/v1/admin/kyc/records/:recordId/reviews | SUPER_ADMIN + kyc.review + step-up | Append a KYC review decision |
| GET | /api/v1/admin/portfolios/:portfolioId | SUPER_ADMIN + portfolio.read | Read portfolio |
| POST | /api/v1/admin/portfolios/:portfolioId/adjustments | SUPER_ADMIN + portfolio.manage + step-up | Record a documented adjustment; never rewrite history |
| GET | /api/v1/admin/products | SUPER_ADMIN + products.read | List products |
| POST | /api/v1/admin/products | SUPER_ADMIN + products.manage + step-up | Create product/version |
| GET | /api/v1/admin/reports | SUPER_ADMIN + reports.read | List reports |
| POST | /api/v1/admin/reports/exports | SUPER_ADMIN + reports.export + step-up | Generate controlled export |
| GET | /api/v1/admin/audit-logs | SUPER_ADMIN + audit.read + step-up | Search audit events |
| PATCH | /api/v1/admin/system-settings/:key | SUPER_ADMIN + system.settings.manage + step-up | Update allowlisted setting |

No endpoint in this catalogue moves money, places orders, or executes investment transactions.

## 8. Sensitive actions and MFA step-up

Require recent MFA step-up for at least:

- Operator account/security changes and session revocation.
- Client invitation, account status changes, and sensitive profile changes.
- KYC approval/rejection and risk-rating changes.
- Portfolio adjustments and any action that changes financial records.
- Document deletion, bulk export, report download, and system settings changes.
- Role/permission changes and operator bootstrap.

A step-up proof must be bound to the authenticated user, action class, and short expiry. It must be single-use where practical. A boolean such as mfaVerified sent by the browser is never accepted as proof.

## 9. Documents and private storage

- Store document metadata and a private storage object key in PostgreSQL; do not store public URLs.
- Use a dedicated Private-bank storage project/bucket, separate from BTCBOX.
- Keep buckets private. The server checks ownership/permission before issuing a short-lived signed URL.
- Validate allowed content types, file size, extension, and file signature; do not trust browser MIME type.
- Quarantine uploads until scanning/validation is complete where scanning is available.
- Log upload, access-link issuance, replacement, and deletion events without logging file contents or signed URLs.
- Do not permit clients to choose arbitrary storage keys or overwrite another user's object.

## 10. Financial data and transaction commands

- Money and quantities use PostgreSQL exact numeric and Prisma Decimal. Never use JavaScript floating-point values as financial truth.
- Read APIs return decimal values as strings with explicit currency/unit.
- Historical portfolio transactions are append-only. Corrections use reversal or adjustment records linked to the original transaction.
- A transaction command must validate account/portfolio ownership, product eligibility, state transition, idempotency, and audit requirements inside a database transaction.
- Valuations must expose as-of time, currency, source, and methodology.
- No execution, settlement, custody, payment, or external broker integration is part of this phase.

## 11. Audit, logging, and observability

Audit security-relevant success and failure outcomes with:
- actor user ID (or anonymous/system actor),
- action key,
- target type and opaque target ID,
- timestamp,
- outcome,
- correlation/request ID,
- minimal before/after field names or safe change summary.

Never log passwords, raw JWTs, cookies, authorization headers, MFA seeds, recovery codes, signed storage URLs, full identity-document contents, or database connection strings.

Audit records are append-only. Operational logs and audit logs are separate stores with separate retention/access policies.

## 12. Rate limiting and abuse controls

Apply server-side rate limits to sign-in, MFA challenge/verification, invitation, password recovery, document upload, export generation, and message submission. Use account/IP/device-aware policies where appropriate, but do not treat IP address as identity. Return 429 with a retry hint. Add upload byte limits, export row/time limits, and request timeouts.

Rate-limit storage must be shared across application instances in production; in-memory counters are not sufficient on serverless deployments.

Implemented in `src/lib/security/rate-limit.ts` — counters live in `app_rate_limits` whenever `DATABASE_URL` is configured, and the same interface falls back to process memory only for local development and tests. `src/lib/auth/login-guard.ts` applies the policy: five wrong passwords lock the address + email pair for fifteen minutes, twenty failures from one address block spraying across accounts, and a verified sign-in clears the pair. Sign-up allows five accounts an hour per address. The maintenance job prunes expired windows.

## 13. Route Handler implementation pattern

Illustrative pseudocode only; this is not executable application code:

```ts
export async function GET(request: Request) {
  const session = await auth();
  const actor = await requireActiveActor(session);
  requirePermission(actor, "clients.read");

  const query = ClientListQuerySchema.parse(
    Object.fromEntries(new URL(request.url).searchParams)
  );

  const result = await clientService.list({
    actor,
    query,
    // service applies server-derived scope and policy
  });

  return Response.json(toClientListDto(result));
}
```

The service must independently enforce the policy for its use case. Do not rely on the UI, Middleware, or a caller-provided actor/client ID.

## 14. Required tests before production

- Unauthenticated request is rejected for every protected route.
- Disabled/deleted user and revoked/expired session are rejected.
- Client A cannot read or mutate Client B's records by changing IDs, query parameters, body fields, or nested resource references.
- Client cannot submit role, clientId, KYC decision, account balance, portfolio value, or audit metadata fields.
- SUPER_ADMIN permission checks and step-up checks are enforced server-side.
- MFA proof expires, is action-bound, and cannot be replayed.
- Idempotency protects duplicate commands and rejects changed-payload key reuse.
- Transaction history cannot be updated/deleted through ordinary APIs.
- Document download is private, owner-checked, short-lived, and not reusable as a public URL.
- Audit records are created for sensitive outcomes and contain no secrets.
- Rate limits work across multiple serverless instances.
- Database unavailability fails closed for protected data.
- API responses never serialize raw Prisma records or secrets.

## 15. Implementation gates

Before writing runtime authentication or API code:

1. Confirm a new, isolated Private-bank PostgreSQL database has been provisioned; verify its project/host identity is not BTCBOX.
2. Create separate Private-bank development, preview, and production environment variables. Keep all secret values outside Git.
3. Pin compatible Next.js, Auth.js, Prisma, and adapter versions in the application package manifest.
4. Validate the Prisma schema and adapter mapping against a disposable Private-bank development database only.
5. Implement and test session revocation, role resolution, ownership-scoped repositories, audit writes, MFA step-up, and rate limiting.
6. Obtain explicit approval before any production database connection, migration, deployment, or real client-data import.

Until these gates are met, this document is the API/authentication contract; it does not imply that a working authentication system or API exists.
