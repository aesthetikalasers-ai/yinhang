-- KYC upload scanning and document expiry.
--
-- Existing rows were accepted before scanning existed, so they start as
-- SKIPPED rather than CLEAN: the column records what actually happened.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'KycScanStatus') THEN
        CREATE TYPE "KycScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'SKIPPED');
    END IF;
END
$$;

ALTER TABLE "app_kyc_documents"
    ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMPTZ(6),
    ADD COLUMN IF NOT EXISTS "scanStatus" "KycScanStatus" NOT NULL DEFAULT 'SKIPPED',
    ADD COLUMN IF NOT EXISTS "scanNote" VARCHAR(500);