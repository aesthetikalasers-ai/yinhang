-- Dual approval (maker-checker) for high-value operator actions.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OperatorApprovalType') THEN
        CREATE TYPE "OperatorApprovalType" AS ENUM ('TRANSFER', 'BALANCE_ADJUSTMENT');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OperatorApprovalStatus') THEN
        CREATE TYPE "OperatorApprovalStatus" AS ENUM ('PENDING', 'PROCESSING', 'APPROVED', 'REJECTED');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "app_operator_approvals" (
    "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "type"            "OperatorApprovalType" NOT NULL,
    "targetId"        VARCHAR(128) NOT NULL,
    "payload"         JSONB NOT NULL,
    "amount"          DECIMAL(24,2),
    "currency"        CHAR(3),
    "requestedById"   VARCHAR(128) NOT NULL,
    "requestedByName" VARCHAR(160) NOT NULL,
    "requestedAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "status"          "OperatorApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "decidedById"     VARCHAR(128),
    "decidedByName"   VARCHAR(160),
    "decidedAt"       TIMESTAMPTZ(6),
    "decisionReason"  VARCHAR(500)
);

-- Only one *open* approval per target; completed rows do not block a later
-- adjustment with the same deterministic target.
CREATE UNIQUE INDEX IF NOT EXISTS "app_operator_approvals_open_target_key"
    ON "app_operator_approvals" ("type", "targetId")
    WHERE "status" IN ('PENDING', 'PROCESSING');

CREATE INDEX IF NOT EXISTS "app_operator_approvals_status_requestedAt_idx"
    ON "app_operator_approvals" ("status", "requestedAt");