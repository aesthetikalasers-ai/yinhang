# 04 — Client and Admin Experience Specification

Status: product and frontend implementation specification. This document does not create a database connection, production data, or live financial functionality.

## 1. Product experience principles

The application is a private wealth-management information platform for one operator and up to 1,000 clients. It must feel calm, discreet, precise, and trustworthy.

- Visual direction: contemporary private-bank portal; restrained typography, generous spacing, clear hierarchy, quiet surfaces, subtle borders, and accessible contrast.
- Avoid crypto-exchange styling, trading-terminal density, casino-like performance colors, excessive gradients, decorative animation, and generic admin-template appearance.
- Use neutral surfaces and a restrained brand accent. Positive/negative colors are reserved for meaningful financial movement and must not be the only signal.
- Use tabular numerals for monetary values, quantities, percentages, and dates where alignment matters.
- Every financial figure must communicate its currency, valuation date/time, and status where relevant.
- Distinguish clearly between cash balance, account metadata, portfolio market value, cost basis, unrealized/realized performance, and informational estimates.
- Never imply that displayed assets are held, guaranteed, executable, or custodied by this platform.
- Do not invent clients, KYC outcomes, products, holdings, balances, returns, transactions, or documents to make a screen look populated. Empty, loading, unavailable, and error states are first-class designs.

## 2. Application shell and navigation

### Client shell

Primary navigation:
- Dashboard
- Accounts
- Portfolio
- Holdings
- Transactions
- Documents
- Statements
- Notifications
- Messages
- Profile and Settings

Desktop:
- Persistent left navigation rail/sidebar with clear active state.
- Top utility area for page title/breadcrumb, notification entry, account menu, and session/security status.
- Main content uses a readable maximum width; wide tables may use the available viewport.
- Avoid nested scroll containers unless a data table genuinely requires one.

Mobile:
- Use a compact top bar with page title and essential actions.
- Use a mobile navigation pattern that remains reachable without covering page actions or content. If a bottom navigation is used, limit it to the most important destinations and provide a clearly accessible route to the remaining pages.
- Respect safe-area insets. Scrollable content must not sit underneath fixed navigation.
- Do not simply shrink desktop tables or force every page into a dense single-column desktop layout. Reflow content according to priority and preserve meaningful two-column groupings when width permits.
- Tables become labeled cards or controlled horizontal data regions according to the data's comparison needs; never silently hide important fields.

### Admin shell

Primary navigation:
- Overview
- Clients
- KYC & Risk
- Portfolios
- Products
- Reports
- Documents
- Audit
- System Settings

Admin shell must be visually distinct enough to prevent operator/client context confusion, but must use the same design system. Show a persistent operator-context indicator and provide a clear route back to the admin overview.

No additional business roles are introduced. Do not add adviser, relationship-manager, compliance-officer, or team-management navigation.

## 3. Shared design system

### Layout and spacing

- Use a consistent spacing scale based on 4px increments.
- Desktop content gutters: 24–32px; compact desktop/tablet: 16–24px; mobile: 16px minimum.
- Cards should group related information, not wrap every individual field.
- Use consistent page header anatomy: title, concise description if needed, primary action, then content.
- Keep primary actions visually obvious and secondary actions quiet.
- Maintain readable line lengths and avoid oversized empty hero areas.

### Typography

- Use a professional sans-serif family with strong legibility.
- Establish a restrained hierarchy for page title, section title, body, labels, metadata, and tabular values.
- Monetary values and table figures use tabular numerals.
- Do not use color or font weight alone to communicate approval, risk, or transaction state.

### Components

Build reusable components for:
- AppShell, ClientNavigation, AdminNavigation, PageHeader, Breadcrumbs
- MetricCard, DataTable, FilterBar, SearchInput, DateRangeFilter
- StatusBadge, EmptyState, ErrorState, LoadingSkeleton
- CurrencyAmount, PercentageValue, ValuationTimestamp, DataSourceLabel
- ConfirmDialog, SidePanel, FormField, FormErrorSummary
- DocumentRow, NotificationItem, AuditEventRow
- AccessDenied, SessionExpired, MfaStepUpPrompt

Use semantic HTML, keyboard-operable controls, visible focus states, accessible labels, and WCAG-conscious contrast. Do not make clickable behavior depend only on hover.

## 4. Client experience

### 4.1 Dashboard

Purpose: a concise overview of the client's information, not a trading screen.

Recommended hierarchy:
1. Greeting and as-of timestamp.
2. Account summary, clearly separated from portfolio valuation.
3. Portfolio value and performance only when supported by dated valuation records and a disclosed methodology.
4. Asset allocation visualization with labels and accessible tabular alternative.
5. Recent recorded activity.
6. Important notifications and pending document requests.

Rules:
- No fabricated market prices, returns, or account balances.
- If valuation data is missing or stale, show “Not available” or “Last valued …” rather than a calculated-looking placeholder.
- Display base currency and valuation timestamp.
- Explain that portfolio valuations are informational and may differ from executable or custodied values.

### 4.2 Profile

- Present personal and contact information in clearly labeled sections.
- Separate read-only verified identity attributes from editable contact preferences.
- Sensitive identity changes require an explicit review workflow; do not silently overwrite verified KYC attributes.
- Show verification status and last-updated metadata without exposing internal operator notes.

### 4.3 Accounts

- List account name/reference (masked where appropriate), account type, currency, status, and account metadata.
- Clearly label whether an account is informational/external or connected through an approved provider.
- Do not display a “withdraw”, “deposit”, “transfer”, or “trade” action unless a separately approved regulated integration is later specified.
- Account metadata is not proof of a cash balance. A balance is shown only when a validated source and as-of timestamp exist.

### 4.4 Portfolio

- Show portfolio name, base currency, valuation date, total market value, and methodology/source context.
- Allocation charts must have an accessible legend and a table equivalent.
- Separate market value, cost basis, realized performance, and unrealized performance.
- Performance must disclose period, currency, valuation method, and treatment of cash flows when available.
- Never infer historical performance from current holdings alone.

### 4.5 Holdings

- Columns: instrument/product, identifier, asset class, quantity, currency, unit price, market value, cost basis, unrealized gain/loss, valuation time.
- Hide or collapse lower-priority columns on narrow screens without losing access to them.
- Provide a detail view for product terms, risk classification, valuation source, and position history where data exists.
- Decimal values must be rendered from exact server-provided decimal strings; do not calculate authoritative money values with JavaScript floating point.

### 4.6 Transactions

- Read-only chronological activity ledger.
- Filters: date range, portfolio/account, transaction type, status, and currency where relevant.
- Show transaction date, description, type, quantity, amount, currency, status, and source/reference.
- Corrections appear as linked reversal/adjustment records; the UI must not offer destructive editing of posted financial history.
- Clearly distinguish imported/recorded activity from executed activity.

### 4.7 Documents and Statements

- Show document name, category, period, issue date, file type, and availability.
- Download/open actions must request an authorized short-lived URL from the server.
- Never expose storage object keys or permanent public URLs.
- Provide clear unavailable, expired, and access-denied states.
- Statements are generated or uploaded records; never fabricate statement documents.

### 4.8 Notifications and Messages

- Show read/unread state, timestamp, concise content, and relevant destination.
- Messages are visible only to conversation members.
- On the operator console, a support agent may open only the clients assigned to them; the all-client view is reserved for a support lead configured with `SUPPORT_OVERSIGHT_EMAILS` (or `ADMIN_EMAIL`, or the first operator account when neither is set). This is enforced by the threads API and every message/read/stream route, not just by the UI.
- Do not expose admin-only notes or another client's conversation.
- Empty states should explain how the client will receive future updates.

### 4.9 Settings

- Profile preferences, notification preferences, password/session security, MFA enrollment, and active-session management.
- Security changes require appropriate re-authentication and step-up MFA.
- Never reveal MFA secrets or recovery codes after their one-time issuance.

## 5. Admin experience

### 5.1 Admin Dashboard

- Operational overview: total client records, onboarding/KYC queue counts, pending document reviews, portfolio valuation freshness, and recent security/audit events.
- Counts must be computed from authorized server data and include an “as of” time.
- Do not create fake charts or sample client names in production UI.
- Highlight stale/missing data as an operational issue rather than presenting it as zero.

### 5.2 Client directory

- Search by permitted identity fields; filter by lifecycle status, onboarding status, group, and risk classification where authorized.
- Use server-side pagination, sorting, and filtering.
- Table columns should prioritize client identifier/name, status, onboarding/KYC state, last activity, and updated date.
- Client detail page sections: overview, profile, accounts, portfolios, documents, KYC history, risk history, activity, and operator notes.
- Operator notes are private to SUPER_ADMIN and must never be returned by client-facing APIs.
- Destructive or sensitive actions require confirmation, reason capture where appropriate, step-up MFA, and audit logging.

### 5.3 KYC & Risk

- Separate pending, approved, rejected, and needs-information views.
- Detail view presents submitted identity data, evidence references, checklist, review history, and current status.
- Review actions: approve, reject, or request additional information, with required reason/comment and explicit confirmation.
- Preserve immutable review events and historical risk-profile versions.
- Do not expose raw identity documents through public URLs.
- Do not claim regulatory compliance merely because a KYC workflow exists. Jurisdiction-specific requirements remain subject to legal/compliance review.

### 5.4 Portfolios

- Search and filter portfolios by client, status, base currency, and valuation freshness.
- Detail view includes positions, valuation snapshots, source/methodology, and recorded transaction history.
- Portfolio and position edits must be explicit, permission-checked, validated, version-aware, and audited.
- Historical valuations and transactions must not be silently rewritten.

### 5.5 Products

- Catalogue for funds, stocks, bonds, deposits, and structured products.
- Product detail includes identifiers, category, currency, issuer/provider, risk classification, key terms, status, and version history where applicable.
- Product catalogue presence does not mean a product is offered, available, suitable, or executable.
- Do not show buy/sell/order-placement actions.

### 5.6 Reports

- Report catalogue with type, reporting period, generation time, status, and creator.
- Exports require explicit permission, server-side scope enforcement, audit events, and private file delivery.
- Large exports should be generated through a durable job/outbox workflow rather than a long-running browser request.
- Every report must state its as-of date, currency, and methodology/limitations where relevant.

### 5.7 Documents

- Filter by client, category, status, and date.
- Upload and classification operations require server-side validation, size/type limits, malware-scanning integration decision, private storage, and audit logging.
- File replacement must preserve an auditable version/history policy.
- Never display a public storage URL.

### 5.8 Audit

- Read-only append-only event explorer.
- Filters: actor, action, target type/ID, outcome, and date range.
- Display correlation ID and event time for investigation.
- Do not provide ordinary edit/delete controls.
- Never display passwords, session tokens, MFA seeds, recovery codes, private keys, or full secret-bearing request payloads.

### 5.9 System Settings

- Only operational settings that are safe to manage through the application.
- Secrets remain in deployment secret management, not in ordinary database settings or client-readable responses.
- Changes require explicit confirmation, step-up MFA, audit logging, and safe validation.
- No self-service role escalation or creation of additional SUPER_ADMIN seats.

## 6. Responsive behavior and breakpoints

Use content-driven breakpoints and test at minimum:
- 360px and 390px mobile widths
- 768px tablet
- 1024px compact desktop
- 1280px desktop
- 1440px wide desktop

Acceptance:
- No page-level horizontal overflow.
- No fixed navigation covering content, form actions, or document controls.
- Tables retain access to every important field through responsive cards, column controls, or deliberate horizontal scrolling.
- Forms remain usable with mobile keyboards; focused inputs and submit actions remain reachable.
- Dialogs and side panels fit the viewport and scroll internally when necessary.
- Touch targets should generally be at least 44px high.
- Respect safe-area insets and browser viewport changes.
- Layout must not rely on hover for essential actions.

## 7. Data presentation states

Every data-driven module must define:
- Initial loading state
- Empty state
- Partial-data state
- Stale-data state
- Permission-denied state
- Not-found state
- Recoverable service error
- Validation error
- Session-expired state

Do not substitute demo records for failed API responses. If a development-only fixture is later introduced, it must be clearly isolated, labeled, impossible to enable in production, and contain synthetic non-identifiable data.

## 8. Interaction and accessibility requirements

- All forms use shared Zod schemas where feasible, with server-side validation authoritative.
- Show field-level errors and a form-level error summary.
- Confirm consequential state transitions and explain their effect.
- Prevent duplicate submissions with pending state and server-side idempotency where required.
- Use optimistic UI only for reversible, low-risk preferences; never optimistically assert financial or KYC state changes.
- Support keyboard navigation, focus management, screen-reader labels, and reduced-motion preferences.
- Charts require text summaries or accessible data tables.

## 9. Frontend module and route ownership

Suggested App Router organization:

```text
src/
  app/
    (auth)/
    (client)/
      client/dashboard/
      client/profile/
      client/accounts/
      client/portfolio/
      client/holdings/
      client/transactions/
      client/documents/
      client/statements/
      client/notifications/
      client/messages/
      client/settings/
    (admin)/
      admin/dashboard/
      admin/clients/
      admin/kyc/
      admin/portfolios/
      admin/products/
      admin/reports/
      admin/documents/
      admin/audit/
      admin/settings/
  components/
    app-shell/
    navigation/
    data-display/
    forms/
    feedback/
    security/
  features/
    dashboard/
    clients/
    accounts/
    portfolio/
    holdings/
    transactions/
    documents/
    kyc/
    products/
    reports/
    notifications/
    messages/
    audit/
  lib/
    format/
    validation/
    permissions/
    api/
```

This is a proposed organization, not a claim that these runtime files already exist. Server-only data access and authorization modules must not be imported into client components.

## 10. Delivery sequence

Implement in this order:
1. Design tokens, typography, shared primitives, application shells, and responsive navigation.
2. Authentication states and role-aware route entry (without weakening server authorization).
3. Client dashboard and profile.
4. Accounts, portfolio, holdings, and transactions.
5. Documents, statements, notifications, messages, and settings.
6. Admin dashboard and client directory/detail.
7. KYC & risk, portfolio operations, and product catalogue.
8. Reports, documents, audit, and system settings.
9. Accessibility, responsive, loading/error/empty-state, and authorization regression tests.

## 11. Definition of done

A page is not complete merely because it renders. It must:
- Match the documented information hierarchy and responsive behavior.
- Use typed DTOs and validated inputs.
- Enforce permissions and ownership on the server for every data operation.
- Render all required data states without fake fallback data.
- Handle loading, error, empty, stale, and unauthorized states.
- Be keyboard and screen-reader usable.
- Pass viewport and overflow checks.
- Avoid leaking sensitive fields in HTML, client bundles, logs, URLs, and downloadable files.
- Include tests for both allowed and denied access paths.
- Make no claims of live financial connectivity or regulated banking capability unless that integration has been separately approved and implemented.
