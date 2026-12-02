# 02 — Database Table Catalogue and Data Dictionary

The Prisma schema is the canonical first implementation of the relational model. PostgreSQL constraints and operational invariants are supplemented by reviewed SQL migrations where Prisma's schema language cannot express the requirement.

## Identity and access

| Table | Purpose | Key relationships / notes |
|---|---|---|
| users | Login identity and account lifecycle | Unique email; optional one-to-one client; status and soft-delete marker |
| operator_seats | The single privileged operator seat | Singleton primary key; unique user reference |
| auth_accounts | Auth.js external provider account links | Unique provider + providerAccountId |
| session_records | Revocable session/JWT tracking | Stores hash of JWT ID, never raw JWT |\n| one_time_tokens | Email verification, password reset, and MFA challenge tokens | Stores only one-way token hashes with purpose, expiry, and consumption state |
| mfa_methods | Enrolled TOTP/WebAuthn/OTP authenticators | TOTP secret stored as authenticated ciphertext |
| mfa_recovery_codes | One-time recovery code hashes | Unique hash; usedAt marks consumption |
| roles | Two supported business roles | SUPER_ADMIN and CLIENT |
| permissions | Capability catalogue | Unique permission key |
| user_roles | Role assignment history | Revocation timestamp; assignment actor |
| role_permissions | Role-to-capability mapping | Unique role + permission |

## Client and onboarding

| Table | Purpose | Key relationships / notes |
|---|---|---|
| clients | Client lifecycle and internal reference | One user per client; unique clientNumber |
| client_profiles | Personal and contact profile | One-to-one with client; sensitive PII |
| client_groups | Admin-defined client grouping | Archivable group master |
| client_group_memberships | Client/group association | Unique client + group |
| client_notes | Private administrator notes | Author and client references; soft deletion |
| kyc_records | Versioned KYC case and current status | Client + version unique; reviewer optional |
| kyc_review_events | Immutable KYC status-transition history | Actor, from/to status, reason, timestamp |
| kyc_document_links | Evidence-to-KYC-case association | Unique case + document |
| risk_profile_versions | Versioned client risk assessment | Client + version unique; assessor and review date |

## Accounts and wealth

| Table | Purpose | Key relationships / notes |
|---|---|---|
| financial_accounts | Informational account register | Client-owned; currency explicit; informational flag defaults true |
| portfolios | Client portfolio container | Client-owned; base currency |
| product_categories | Product taxonomy | Unique category code |
| products | Product catalogue | Category, type, issuer, currency, risk metadata |
| product_versions | Effective-dated product terms | Product + version unique; terms JSON |
| portfolio_positions | Current position state | Portfolio + product unique; exact Decimal quantity |
| portfolio_transactions | Append-oriented transaction/event history | Portfolio, optional product, reversal self-reference, idempotency key |
| portfolio_valuations | Point-in-time portfolio valuation | Portfolio + as-of + currency unique; source and methodology |\n| position_valuations | Position-level valuation within a portfolio snapshot | Snapshot + position unique; source price, FX rate, valuation time |\n| fx_rates | Timestamped currency conversion observations | Base + quote + source + as-of unique; no implicit current-rate assumption |

## Documents and communication

| Table | Purpose | Key relationships / notes |
|---|---|---|
| documents | Private file metadata and object reference | Optional client owner, uploader, private bucket/key, scan status |
| notifications | Client notification and delivery state | Client-owned; channel/status timestamps |
| conversations | Client message thread | Bound to one client |
| conversation_members | Explicit user membership in thread | Unique conversation + user |
| messages | Message content and sender | Thread + sender; edited/deleted timestamps |

## Reporting and governance

| Table | Purpose | Key relationships / notes |
|---|---|---|
| reports | Generated report metadata and storage key | Optional client scope; snapshot timestamp and parameters |
| audit_logs | Security and sensitive business audit events | Actor, action, target, outcome, correlation ID |
| activity_logs | Lower-risk user activity feed | User, event type, optional metadata |
| system_settings | Non-secret operational configuration | JSON value; secret values must be external secret references only |
| idempotency_keys | Request de-duplication records | Unique scope + key; request hash and expiry |
| outbox_events | Durable asynchronous event delivery | Retry status, attempt count, availability time |

## Sensitive data handling

- client_profiles contains personal information. Restrict access at service and database roles; never include it in broad client list projections.
- mfa_methods.secretCiphertext contains encrypted TOTP seed material. The encryption key must be stored outside PostgreSQL in a managed secret/KMS system; include key version metadata in the ciphertext envelope.
- mfa_recovery_codes.codeHash stores only one-way hashes.
- session_records.jwtIdHash stores only a keyed hash of the JWT ID.\n- one_time_tokens.tokenHash stores only a one-way hash; token purpose, expiry, and one-time consumption are checked atomically.
- documents stores a private storage object key, not a public URL. The object itself lives in a private bucket.
- audit_logs.beforeData and afterData must be allowlisted/redacted. Never store passwords, tokens, MFA seeds, recovery codes, raw identity-document contents, or full payment credentials.
- system_settings must never store raw secrets. isSecretRef indicates that a value is a non-sensitive reference to an external secret.
- Provider access/refresh/ID tokens in auth_accounts require encryption-at-rest at the application/provider adapter layer or should be omitted when the application uses credentials-only authentication. The initial Auth.js design uses JWT sessions with custom credential/session services; it is not a drop-in stock Prisma Adapter schema. If OAuth/database adapter support is later required, implement and validate an explicit adapter mapping rather than assuming Auth.js model compatibility.

## Financial data semantics

- financial_accounts are account metadata only in this initial scope. They do not imply custody, bank ledger integration, or an authoritative cash balance.
- Monetary amounts use Decimal(24,8) and quantities/prices use Decimal(28,10) as initial precision choices; final precision must be checked against supported instruments and currencies before launch.
- All amounts carry a currency code. Do not aggregate across currencies without a timestamped FX rate and an explicit conversion methodology.
- portfolio_transactions are event history. Correct errors with reversal/adjustment records; do not overwrite posted events.
- portfolio_positions is a maintained current-state projection. Reconciliation against transaction events is required.
- portfolio_valuations records snapshots and valuation source/methodology; it is not a live price feed.\n- position_valuations records the per-holding values used to build a snapshot.\n- fx_rates records timestamped FX observations; reports must select an explicit rate source and as-of policy.

## Deletion and retention

- Use deletedAt only for entities where business/legal policy permits reversible hiding.
- Do not cascade-delete financial transactions, audit logs, KYC decisions, or retained evidence.
- Account closure and client closure are status transitions, not physical deletes.
- Retention periods, legal holds, and data-subject deletion workflows require jurisdiction-specific legal approval before implementation.
