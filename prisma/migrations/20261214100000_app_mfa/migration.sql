-- TOTP second factor and recovery codes.
--
-- Secrets are stored encrypted (AES-256-GCM, key derived from AUTH_SECRET); the
-- operator console can reset an enrolment but can never read the secret.
-- `lastUsedStep` makes a code that was already accepted unusable again.

CREATE TABLE IF NOT EXISTS "app_mfa_methods" (
    "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"           UUID NOT NULL,
    "type"             VARCHAR(16) NOT NULL DEFAULT 'TOTP',
    "label"            VARCHAR(80),
    "secretCiphertext" TEXT NOT NULL,
    "verifiedAt"       TIMESTAMPTZ(6),
    "lastUsedAt"       TIMESTAMPTZ(6),
    "lastUsedStep"     INTEGER,
    "disabledAt"       TIMESTAMPTZ(6),
    "createdAt"        TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "app_mfa_methods_userId_disabledAt_idx"
    ON "app_mfa_methods" ("userId", "disabledAt");

CREATE TABLE IF NOT EXISTS "app_mfa_recovery_codes" (
    "id"        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"    UUID NOT NULL,
    "codeHash"  VARCHAR(128) NOT NULL UNIQUE,
    "usedAt"    TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "app_mfa_recovery_codes_userId_usedAt_idx"
    ON "app_mfa_recovery_codes" ("userId", "usedAt");