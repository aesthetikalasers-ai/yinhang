-- Operator MFA.
--
-- Client rows are keyed by UUID; an operator derived from environment variables
-- uses `env-<hash>`, so the subject id must be text. `subjectType` keeps the two
-- populations apart and lets an operator enrol a factor without a client row.
--
-- Existing client rows are preserved: `userId` converts UUID -> text losslessly
-- and the new column defaults to 'client'.

ALTER TABLE "app_mfa_methods"
    ADD COLUMN IF NOT EXISTS "subjectType" VARCHAR(16) NOT NULL DEFAULT 'client';

ALTER TABLE "app_mfa_methods"
    ALTER COLUMN "userId" TYPE VARCHAR(128) USING "userId"::text;

DROP INDEX IF EXISTS "app_mfa_methods_userId_disabledAt_idx";

CREATE INDEX IF NOT EXISTS "app_mfa_methods_subjectType_userId_disabledAt_idx"
    ON "app_mfa_methods" ("subjectType", "userId", "disabledAt");

ALTER TABLE "app_mfa_recovery_codes"
    ADD COLUMN IF NOT EXISTS "subjectType" VARCHAR(16) NOT NULL DEFAULT 'client';

ALTER TABLE "app_mfa_recovery_codes"
    ALTER COLUMN "userId" TYPE VARCHAR(128) USING "userId"::text;

DROP INDEX IF EXISTS "app_mfa_recovery_codes_userId_usedAt_idx";

CREATE INDEX IF NOT EXISTS "app_mfa_recovery_codes_subjectType_userId_usedAt_idx"
    ON "app_mfa_recovery_codes" ("subjectType", "userId", "usedAt");