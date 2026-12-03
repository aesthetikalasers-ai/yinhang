-- Saved beneficiaries and generated statements.
--
-- Beneficiaries carry a cooling period; statements store only the storage path
-- of a generated PDF (bytes never live in Postgres).

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'BeneficiaryStatus') THEN
        CREATE TYPE "BeneficiaryStatus" AS ENUM ('ACTIVE', 'BLOCKED');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "app_beneficiaries" (
    "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "clientId"     UUID NOT NULL,
    "name"         VARCHAR(160) NOT NULL,
    "clientNumber" VARCHAR(40)  NOT NULL,
    "bankName"     VARCHAR(160),
    "reference"    VARCHAR(200),
    "status"       "BeneficiaryStatus" NOT NULL DEFAULT 'ACTIVE',
    "coolingUntil" TIMESTAMPTZ(6) NOT NULL,
    "createdAt"    TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "lastUsedAt"   TIMESTAMPTZ(6),
    CONSTRAINT "app_beneficiaries_clientId_clientNumber_key" UNIQUE ("clientId", "clientNumber")
);

CREATE INDEX IF NOT EXISTS "app_beneficiaries_clientId_createdAt_idx"
    ON "app_beneficiaries" ("clientId", "createdAt");

CREATE TABLE IF NOT EXISTS "app_statements" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "clientId"    UUID NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd"   DATE NOT NULL,
    "storagePath" VARCHAR(512) NOT NULL,
    "entryCount"  INTEGER NOT NULL,
    "generatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "app_statements_clientId_periodStart_periodEnd_key"
        UNIQUE ("clientId", "periodStart", "periodEnd")
);

CREATE INDEX IF NOT EXISTS "app_statements_clientId_periodStart_idx"
    ON "app_statements" ("clientId", "periodStart");