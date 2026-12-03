-- Transfer approval queue.
--
-- The queue used to live in the `app_json_store` document next to the ledger
-- tables, which meant a hold, the request row and the settlement could not share
-- one transaction. This table lets all three be written atomically.
--
-- Additive migration: new type, new table, new indexes, one optional foreign key.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TransferRequestStatus') THEN
        CREATE TYPE "TransferRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "app_transfer_requests" (
    "id"                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "clientId"          UUID NOT NULL,
    "clientName"        VARCHAR(160) NOT NULL,
    "clientNumber"      VARCHAR(40)  NOT NULL,
    "fromAccountId"     UUID NOT NULL,
    "fromAccountMasked" VARCHAR(32)  NOT NULL,
    "currency"          CHAR(3)      NOT NULL,
    "toClientNumber"    VARCHAR(40)  NOT NULL,
    "toClientName"      VARCHAR(160) NOT NULL,
    "toAccountMasked"   VARCHAR(32)  NOT NULL,
    "amount"            DECIMAL(24,2) NOT NULL,
    "reference"         VARCHAR(200) NOT NULL DEFAULT '',
    "status"            "TransferRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt"       TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "decidedAt"         TIMESTAMPTZ(6),
    "decidedBy"         VARCHAR(160),
    "decisionReason"    VARCHAR(500),
    "holdTransactionId" UUID,
    CONSTRAINT "app_transfer_requests_holdTransactionId_fkey"
        FOREIGN KEY ("holdTransactionId") REFERENCES "app_transactions" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "app_transfer_requests_status_requestedAt_idx"
    ON "app_transfer_requests" ("status", "requestedAt");

CREATE INDEX IF NOT EXISTS "app_transfer_requests_clientId_requestedAt_idx"
    ON "app_transfer_requests" ("clientId", "requestedAt");

CREATE INDEX IF NOT EXISTS "app_transfer_requests_holdTransactionId_idx"
    ON "app_transfer_requests" ("holdTransactionId");
