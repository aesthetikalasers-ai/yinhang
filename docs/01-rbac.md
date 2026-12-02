# 01 — RBAC Permission Matrix

## Role model

Exactly two application roles are supported:
- SUPER_ADMIN — one active human operator account.
- CLIENT — an authenticated end user.

No staff sub-roles are defined. The permission catalog is capability-based; route names are not permissions.

## Permission matrix

| Capability | SUPER_ADMIN | CLIENT |
|---|---:|---:|
| View admin dashboard and aggregate metrics | Allow | Deny |
| List/search clients | Allow | Deny |
| View or update any client record | Allow | Deny |
| View/update own profile | Allow | Allow (own record only) |
| Manage client groups and private admin notes | Allow | Deny |
| View own accounts | Allow | Allow (own records only) |
| Manage account metadata | Allow | Deny |
| View own portfolio, positions, transactions | Allow | Allow (own records only) |
| Manage portfolio and position records | Allow | Deny |
| View product catalogue | Allow | Allow (published products only) |
| Create/update/archive products | Allow | Deny |
| Submit KYC evidence | Deny as client action | Allow (own case only) |
| Review/approve/reject KYC | Allow | Deny |
| View own KYC status | Allow | Allow (own case only) |
| Set/review risk rating | Allow | Deny |
| Upload own documents | Allow | Allow (own permitted categories only) |
| Manage/download any client's documents | Allow | Deny |
| Download own statements/reports | Allow | Allow (own reports only) |
| Generate/export client reports | Allow | Deny |
| Send broadcast or client notification | Allow | Deny |
| Read/respond to own message thread | Allow | Allow (own thread only) |
| Read audit logs | Allow | Deny |
| Read own security/activity history | Allow | Allow (own events only) |
| Manage users, roles, permissions, MFA policy | Allow, step-up MFA | Deny |
| Change global system configuration | Allow, step-up MFA | Deny |

The SUPER_ADMIN row does not bypass audit, validation, MFA step-up, or domain invariants. Administrative access is broad but remains attributable and logged.

## Permission catalog

| Permission key | Intended operation |
|---|---|
| dashboard.admin.read | Read administrative dashboard |
| client.list | List/search clients |
| client.read | Read client record |
| client.update | Update client profile |
| client.group.manage | Manage client groups |
| client.note.manage | Create/update private admin notes |
| account.read | Read account metadata |
| account.manage | Manage account metadata |
| portfolio.read | Read portfolio and holdings |
| portfolio.manage | Manage portfolio records |
| position.manage | Create/update position state through audited domain service |
| transaction.read | Read portfolio transaction history |
| transaction.adjust | Post an adjustment/reversal; never silently rewrite history |
| product.read | Read permitted product catalogue |
| product.manage | Create/update/archive product definitions |
| kyc.read | Read KYC cases |
| kyc.submit | Submit own KYC evidence |
| kyc.review | Review and decide KYC cases |
| risk.read | Read risk profile |
| risk.update | Create a new risk-profile version |
| document.upload | Upload permitted documents |
| document.read | Read/download authorized documents |
| document.manage | Classify, quarantine, retain, or archive documents |
| report.read | Read reports |
| report.export | Generate/download authorized exports |
| notification.read | Read own notifications |
| notification.send | Send notifications |
| message.read | Read authorized conversation messages |
| message.send | Send messages within authorized conversation |
| audit.read | Read audit events |
| activity.read.own | Read own activity/security history |
| user.manage | Provision, suspend, and manage users |
| access.manage | Manage role/permission assignments |
| mfa.policy.manage | Manage MFA policy and recovery controls |
| system.configure | Change non-secret system configuration |

## Enforcement contract

1. Authenticate the actor from the server-verified Auth.js session.
2. Resolve active account status and MFA assurance.
3. Check the required permission using a centralized authorization service.
4. For CLIENT, derive client identity from the authenticated user relation; never accept clientId as proof of ownership.
5. Apply ownership filters in the database query itself, not only after fetching records.
6. Validate payload and state transition with Zod and domain services.
7. Execute multi-record writes in a database transaction.
8. Append audit event for sensitive reads/writes and all administrative mutations.
9. Return only fields needed by the caller.

## Important special cases

- A client can access a report only when its client owner matches the authenticated identity.
- A signed storage URL is a temporary capability. It may be minted only after checking document ownership, classification, case state, and requested operation.
- KYC submit and KYC review are distinct operations. A client cannot decide their own case.
- SUPER_ADMIN account creation and recovery are bootstrap/operational procedures, not public signup flows.
- Role assignment must be server-only, audited, and protected by recent MFA. The system must reject any change that would create a second active SUPER_ADMIN.
- A permission check is not a substitute for record ownership, MFA, validation, or audit.
