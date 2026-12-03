-- Approval expiry and reminders.
--
-- Open approvals expire after a TTL; an expired transfer approval also releases
-- the client's hold. `remindedAt` keeps the reminder email to one per approval.

ALTER TYPE "OperatorApprovalStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

ALTER TABLE "app_operator_approvals"
    ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMPTZ(6),
    ADD COLUMN IF NOT EXISTS "remindedAt" TIMESTAMPTZ(6);

UPDATE "app_operator_approvals"
SET "expiresAt" = "requestedAt" + interval '24 hours'
WHERE "expiresAt" IS NULL;

ALTER TABLE "app_operator_approvals"
    ALTER COLUMN "expiresAt" SET NOT NULL;