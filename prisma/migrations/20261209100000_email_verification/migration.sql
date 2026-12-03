-- Email verification.
--
-- Existing accounts are marked verified so the new gate does not lock anybody
-- out on deploy. New registrations start unverified and cannot sign in until the
-- emailed link is consumed.

ALTER TYPE "AuthTokenPurpose" ADD VALUE IF NOT EXISTS 'EMAIL_VERIFICATION';

ALTER TABLE "app_accounts"
    ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMPTZ(6);

UPDATE "app_accounts"
SET "emailVerifiedAt" = now()
WHERE "emailVerifiedAt" IS NULL;