-- One-time credential tokens, starting with password reset.
--
-- The link carries a 32-byte random token; this table stores only its sha256.
-- A token is single-use (`consumedAt`) and short-lived (`expiresAt`), and a new
-- request invalidates the previous outstanding token for the same user.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AuthTokenPurpose') THEN
        CREATE TYPE "AuthTokenPurpose" AS ENUM ('PASSWORD_RESET');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "app_auth_tokens" (
    "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"        UUID NOT NULL,
    "purpose"       "AuthTokenPurpose" NOT NULL,
    "tokenHash"     VARCHAR(128) NOT NULL UNIQUE,
    "expiresAt"     TIMESTAMPTZ(6) NOT NULL,
    "consumedAt"    TIMESTAMPTZ(6),
    "requestIpHash" VARCHAR(128),
    "createdAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "app_auth_tokens_userId_purpose_consumedAt_idx"
    ON "app_auth_tokens" ("userId", "purpose", "consumedAt");

CREATE INDEX IF NOT EXISTS "app_auth_tokens_expiresAt_idx"
    ON "app_auth_tokens" ("expiresAt");