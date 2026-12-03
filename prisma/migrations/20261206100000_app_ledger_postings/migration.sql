-- Double-entry ledger: journal entries and their postings.
--
-- Every client balance change now writes a balanced entry (sum of DEBIT equals
-- sum of CREDIT) in the same transaction as the balance update. Internal legs
-- use a named system account (cash clearing, securities clearing, adjustments,
-- opening balance) so entries that touch the outside world still balance.
--
-- Existing balances are carried in as one OPENING entry per non-zero account, so
-- the reconciliation report starts from a consistent baseline.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PostingDirection') THEN
        CREATE TYPE "PostingDirection" AS ENUM ('DEBIT', 'CREDIT');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LedgerEntryKind') THEN
        CREATE TYPE "LedgerEntryKind" AS ENUM (
            'OPENING', 'DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'TRADE', 'ADJUSTMENT', 'FEE', 'REVERSAL'
        );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LedgerEntryStatus') THEN
        CREATE TYPE "LedgerEntryStatus" AS ENUM ('POSTED', 'REVERSED');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "app_ledger_entries" (
    "id"             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "reference"      VARCHAR(48)  NOT NULL UNIQUE,
    "kind"           "LedgerEntryKind"   NOT NULL,
    "status"         "LedgerEntryStatus" NOT NULL DEFAULT 'POSTED',
    "description"    VARCHAR(200) NOT NULL,
    "idempotencyKey" VARCHAR(128) UNIQUE,
    "recordedById"   VARCHAR(128),
    "occurredAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "reversalOfId"   UUID,
    "createdAt"      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "app_ledger_entries_reversalOfId_fkey"
        FOREIGN KEY ("reversalOfId") REFERENCES "app_ledger_entries" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "app_ledger_entries_occurredAt_idx"
    ON "app_ledger_entries" ("occurredAt");

CREATE INDEX IF NOT EXISTS "app_ledger_entries_kind_occurredAt_idx"
    ON "app_ledger_entries" ("kind", "occurredAt");

CREATE TABLE IF NOT EXISTS "app_postings" (
    "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "entryId"       UUID NOT NULL,
    "accountId"     UUID,
    "systemAccount" VARCHAR(40),
    "direction"     "PostingDirection" NOT NULL,
    "amount"        DECIMAL(24,2) NOT NULL,
    "currency"      CHAR(3) NOT NULL,
    "createdAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "app_postings_entryId_fkey"
        FOREIGN KEY ("entryId") REFERENCES "app_ledger_entries" ("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "app_postings_accountId_fkey"
        FOREIGN KEY ("accountId") REFERENCES "app_bank_accounts" ("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "app_postings_one_account"
        CHECK ((("accountId" IS NOT NULL)::int + ("systemAccount" IS NOT NULL)::int) = 1),
    CONSTRAINT "app_postings_amount_positive" CHECK ("amount" > 0)
);

CREATE INDEX IF NOT EXISTS "app_postings_entryId_idx"
    ON "app_postings" ("entryId");

CREATE INDEX IF NOT EXISTS "app_postings_accountId_createdAt_idx"
    ON "app_postings" ("accountId", "createdAt");

CREATE INDEX IF NOT EXISTS "app_postings_systemAccount_createdAt_idx"
    ON "app_postings" ("systemAccount", "createdAt");

-- Carry existing balances in as opening entries. Idempotent: only runs when no
-- OPENING entry exists yet, and each leg is inserted only if missing.
INSERT INTO "app_ledger_entries" ("id", "reference", "kind", "description", "occurredAt")
SELECT gen_random_uuid(),
       'OPEN-' || replace(a."id"::text, '-', ''),
       'OPENING',
       'Opening balance',
       now()
FROM "app_bank_accounts" a
WHERE a."balance" <> 0
  AND NOT EXISTS (SELECT 1 FROM "app_ledger_entries" e WHERE e."kind" = 'OPENING');

INSERT INTO "app_postings" ("id", "entryId", "accountId", "direction", "amount", "currency")
SELECT gen_random_uuid(),
       e."id",
       a."id",
       CASE WHEN a."balance" > 0 THEN 'DEBIT'::"PostingDirection" ELSE 'CREDIT'::"PostingDirection" END,
       abs(a."balance"),
       a."currency"
FROM "app_ledger_entries" e
JOIN "app_bank_accounts" a
  ON e."reference" = 'OPEN-' || replace(a."id"::text, '-', '')
WHERE e."kind" = 'OPENING'
  AND NOT EXISTS (
      SELECT 1 FROM "app_postings" p WHERE p."entryId" = e."id" AND p."accountId" = a."id"
  );

INSERT INTO "app_postings" ("id", "entryId", "systemAccount", "direction", "amount", "currency")
SELECT gen_random_uuid(),
       e."id",
       'OPENING_BALANCE',
       CASE WHEN a."balance" > 0 THEN 'CREDIT'::"PostingDirection" ELSE 'DEBIT'::"PostingDirection" END,
       abs(a."balance"),
       a."currency"
FROM "app_ledger_entries" e
JOIN "app_bank_accounts" a
  ON e."reference" = 'OPEN-' || replace(a."id"::text, '-', '')
WHERE e."kind" = 'OPENING'
  AND NOT EXISTS (
      SELECT 1 FROM "app_postings" p
      WHERE p."entryId" = e."id" AND p."systemAccount" = 'OPENING_BALANCE'
  );
