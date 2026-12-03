-- KYC documents and status history.
--
-- Bytes are never stored in Postgres: `storagePath` points at a private object
-- (Supabase Storage) or at a file under the data directory in development.
-- Access is mediated by an authenticated route that checks ownership first.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AppKycDocumentType') THEN
        CREATE TYPE "AppKycDocumentType" AS ENUM (
            'PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENCE', 'PROOF_OF_ADDRESS',
            'SELFIE', 'SOURCE_OF_FUNDS', 'OTHER'
        );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AppKycDocumentStatus') THEN
        CREATE TYPE "AppKycDocumentStatus" AS ENUM ('UPLOADED', 'APPROVED', 'REJECTED');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "app_kyc_documents" (
    "id"             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "clientId"       UUID NOT NULL,
    "type"           "AppKycDocumentType" NOT NULL,
    "originalName"   VARCHAR(255) NOT NULL,
    "mimeType"       VARCHAR(120) NOT NULL,
    "sizeBytes"      INTEGER NOT NULL,
    "storagePath"    VARCHAR(512) NOT NULL UNIQUE,
    "checksumSha256" CHAR(64),
    "status"         "AppKycDocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "reviewNote"     VARCHAR(1000),
    "reviewedAt"     TIMESTAMPTZ(6),
    "reviewedBy"     VARCHAR(160),
    "uploadedAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "app_kyc_documents_clientId_uploadedAt_idx"
    ON "app_kyc_documents" ("clientId", "uploadedAt");

CREATE INDEX IF NOT EXISTS "app_kyc_documents_status_idx"
    ON "app_kyc_documents" ("status");

CREATE TABLE IF NOT EXISTS "app_kyc_events" (
    "id"         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "clientId"   UUID NOT NULL,
    "fromStatus" "KycStatus",
    "toStatus"   "KycStatus" NOT NULL,
    "note"       VARCHAR(1000),
    "actorId"    VARCHAR(128) NOT NULL,
    "actorName"  VARCHAR(160) NOT NULL,
    "createdAt"  TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "app_kyc_events_clientId_createdAt_idx"
    ON "app_kyc_events" ("clientId", "createdAt");