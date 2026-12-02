# 01 — Conceptual Domain ER Model

This is the first-stage conceptual model. Exact Prisma fields, SQL constraints, indexes, enums, and migrations belong to Phase 2.

```mermaid
erDiagram
  USERS ||--o| CLIENTS : client_identity
  USERS ||--o{ SESSIONS : owns
  USERS ||--o{ MFA_METHODS : enrolls
  USERS ||--o{ AUDIT_LOGS : performs
  CLIENTS ||--|| CLIENT_PROFILES : has
  CLIENTS ||--o{ CLIENT_GROUP_MEMBERSHIPS : belongs
  CLIENT_GROUPS ||--o{ CLIENT_GROUP_MEMBERSHIPS : contains
  CLIENTS ||--o{ KYC_RECORDS : submits
  KYC_RECORDS ||--o{ KYC_DOCUMENT_LINKS : evidence
  DOCUMENTS ||--o{ KYC_DOCUMENT_LINKS : referenced
  CLIENTS ||--o{ RISK_PROFILE_VERSIONS : assessed
  CLIENTS ||--o{ ACCOUNTS : owns
  CLIENTS ||--o{ PORTFOLIOS : owns
  PORTFOLIOS ||--o{ PORTFOLIO_POSITIONS : contains
  PRODUCTS ||--o{ PORTFOLIO_POSITIONS : instrument
  PORTFOLIOS ||--o{ PORTFOLIO_TRANSACTIONS : records
  PRODUCTS ||--o{ PORTFOLIO_TRANSACTIONS : instrument
  CLIENTS ||--o{ DOCUMENTS : owns
  CLIENTS ||--o{ NOTIFICATIONS : receives
  CLIENTS ||--o{ CONVERSATIONS : participates
  CONVERSATIONS ||--o{ MESSAGES : contains
  USERS ||--o{ MESSAGES : authors
  USERS ||--o{ ACTIVITY_LOGS : generates
  ROLES ||--o{ USER_ROLES : assigned
  USERS ||--o{ USER_ROLES : has
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : included
```

## Domain aggregates

| Aggregate | Root | Main related entities | Integrity boundary |
|---|---|---|---|
| Identity | User | Role, Permission, Session, MFA method | One active operator; client identity linked to one user |
| Client | Client | Profile, group membership, notes | Client data access scoped to owning client |
| KYC | KYC record | Document links, review events, risk profile versions | Review transitions validated and audited |
| Account | Account | Client, currency, status | Ownership and currency changes require controlled workflow |
| Portfolio | Portfolio | Positions, transactions, valuation snapshots | Position state reconciles to events and valuation snapshots |
| Product | Product | Category, terms, risk metadata | Terms are versioned; historical holdings retain product reference |
| Document | Document | Storage object metadata, owner, classification | Private object; metadata and ownership checked before download |
| Communication | Conversation / Notification | Message, recipient, delivery status | Every item has explicit recipient scope |
| Governance | Audit event | Actor, action, target, outcome | Append-only behavior and restricted database privileges |

## Modeling rules

1. Use stable UUID identifiers for externally addressable records.
2. Use explicit foreign keys and restrictive deletion behavior for financial and audit history.
3. Soft deletion may apply to selected master data, but must not erase audit events, KYC decisions, transactions, or retention evidence.
4. Keep KYC review events and risk-profile versions as history.
5. A document row stores metadata and a storage object key, not a public URL or raw file bytes.
6. Portfolio transactions are events; positions are current derived/maintained state and must be reconcilable.
7. Store currency and exact decimal precision on all monetary and quantity values.
8. Check sender and recipient/conversation membership for every message read and write.
9. Audit actor may be a user or system process; include actor type and correlation/request ID.
10. Enforce the single active SUPER_ADMIN invariant beyond UI validation.

## Phase 2 decisions

- Exact column types, nullability, unique constraints, and delete policies
- Whether account balances are imported informational values or backed by a regulated custodian integration
- Product identifier model and product-term versioning
- Valuation snapshot granularity and base-currency conversion source
- KYC document retention, legal basis, and regional data residency
- Audit retention and tamper-evidence strategy
- Message thread membership and notification delivery model
