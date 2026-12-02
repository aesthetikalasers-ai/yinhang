# 02 — Index Strategy, Constraints, and Migration Controls

## 1. Indexing principles

1. Every foreign-key access path used in list/detail queries must be indexed where PostgreSQL does not already receive a useful index from a unique constraint.
2. Index the actual filter and sort combinations used by the application, not every column.
3. Prefer composite indexes with equality/filter columns first and ordered/range columns later.
4. Keep indexes small; measure query plans with representative data before adding speculative indexes.
5. Use cursor pagination over stable unique ordering (for example createdAt + id) for large or frequently changing lists.
6. Avoid indexing sensitive text/PII unless a documented query requirement exists.
7. Use partial indexes for active/unrevoked rows where they materially reduce index size; create these through SQL migrations because Prisma schema does not express all PostgreSQL partial-index features.

## 2. Important indexes already declared in Prisma

| Table | Index / unique key | Query it supports |
|---|---|---|
| users | unique email; status + deletedAt | Sign-in and active-user administration |
| session_records | userId + revokedAt + expiresAt; expiresAt | Session validation/revocation and cleanup |\n| one_time_tokens | userId + purpose + consumedAt + expiresAt; expiresAt | One-time token validation and expiry cleanup |
| user_roles | userId + revokedAt; roleId + revokedAt | Effective role lookup |
| clients | status + deletedAt; unique clientNumber | Client list and direct lookup |
| client_profiles | legalLastName + legalFirstName; residencyCountry | Admin search and filtering |
| kyc_records | status + submittedAt; clientId + createdAt | Review queue and client KYC history |
| risk_profile_versions | clientId + assessedAt; riskLevel + nextReviewAt | Risk history and upcoming review |
| financial_accounts | clientId + status | Client account list |
| portfolios | clientId + status | Client portfolio list |
| products | categoryId + status; type + status; riskLevel + status | Product catalogue filters |
| portfolio_positions | unique portfolioId + productId | Position lookup per portfolio |
| portfolio_transactions | portfolioId + tradeDate; status + createdAt | Transaction history and operations queue |
| portfolio_valuations | unique portfolioId + asOf + baseCurrency | Snapshot lookup |\n| position_valuations | unique portfolioValuationId + positionId; positionId + pricedAt | Per-position snapshot detail |\n| fx_rates | unique baseCurrency + quoteCurrency + source + asOf | Timestamped FX observation lookup |
| documents | clientId + classification + status | Client document centre and review |
| notifications | clientId + status + createdAt; status + scheduledAt | Inbox and delivery queue |
| messages | conversationId + createdAt | Thread pagination |
| audit_logs | actorUserId + createdAt; targetType + targetId + createdAt; action + createdAt | Audit investigations |
| idempotency_keys | unique scope + key; expiresAt | Request de-duplication and cleanup |
| outbox_events | status + availableAt | Worker claim queue |

## 3. PostgreSQL constraints to add in reviewed SQL migrations

Prisma schema does not represent every required database invariant. Add SQL migrations for:

- Currency columns: CHECK (currency matches three uppercase ISO-like letters) and equivalent checks for baseCurrency / costCurrency.
- Non-negative sizeBytes, attempts, and version values.
- Valid date ranges: report period end must not precede period start; product effectiveTo must not precede effectiveFrom; settlement date rules.
- Product ISIN format validation where ISIN is used.
- Prevent more than one active TOTP primary method per user using a partial unique index.
- Prevent mutation/deletion of posted portfolio transaction events except controlled reversal metadata through a narrowly scoped database function or privileged service.
- Ensure a transaction cannot reverse itself and reversal links are unique if the business rule is one reversal per original event.
- Protect append-only audit and KYC review tables from UPDATE/DELETE using restricted database grants and, if required by the threat model, database triggers.
- Ensure only the operator-seat user may hold the SUPER_ADMIN role. Use a PostgreSQL trigger or a single controlled security-definer function; do not rely solely on UI validation.
- Ensure conversation membership and client ownership are checked in application services; ordinary foreign keys cannot enforce all cross-row authorization rules.

### Single operator invariant

operator_seats has a fixed singleton primary key (SUPER_ADMIN) and a unique userId. Provisioning must create exactly one seat and assign it to the designated operator. Authorization for privileged operations must verify that the authenticated user matches this seat. The SUPER_ADMIN role assignment must be kept consistent by a database trigger or a single restricted provisioning function. Never allow self-service role escalation.

## 4. Migration workflow

1. Create a migration from the reviewed Prisma schema in a development database.
2. Review generated SQL manually, including foreign keys, delete actions, indexes, enum changes, and numeric precision.
3. Add supplemental PostgreSQL SQL constraints/triggers in the same migration directory.
4. Apply migrations to a disposable database and run schema validation plus integration tests.
5. Verify rollback/recovery strategy; production schema changes should use forward-fix migrations unless a tested rollback is safe.
6. Run migrations as a dedicated deployment identity with DDL permissions; runtime application credentials should not have schema-owner privileges.
7. Use expand-and-contract for changes to large or live tables.
8. Back up before production migration and verify restore procedures separately.
9. Never use production customer data in development, CI, or preview deployments.

## 5. Prisma commands (once package setup is delivered)

~~~bash
npx prisma format
npx prisma validate
npx prisma migrate dev --name init_core
npx prisma generate
npx prisma migrate deploy
~~~

Do not run migrate dev against production. Production uses reviewed, committed migrations and migrate deploy.

## 6. Database roles

Recommended PostgreSQL identities:
- pb_migrator: DDL/migration role, used only in controlled deployment.
- pb_app: runtime least-privilege role for application queries and approved writes.
- pb_readonly: optional reporting/operations role with explicit read-only grants.
- Backup identity: managed by database provider, separate from app credentials.

The application role must not own tables or have permission to disable triggers, alter schema, or truncate audit/financial history.
