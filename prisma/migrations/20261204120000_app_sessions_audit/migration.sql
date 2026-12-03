-- Revocable sessions and an append-only audit trail.
--
-- Both tables are additive: nothing in the existing schema changes, so the
-- migration can be applied to a live database without downtime.
--
-- `app_sessions` replaces the "signed cookie is the whole session" model. The
-- cookie carries a token id (`jti`); only its sha256 is stored here. Revoking the
-- row (or deleting it) signs the device out immediately, instead of waiting for
-- the cookie to expire.

CREATE TABLE IF NOT EXISTS "app_sessions" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "subjectId"   VARCHAR(128) NOT NULL,
    "subjectType" VARCHAR(16)  NOT NULL,
    "jtiHash"     VARCHAR(128) NOT NULL,
    "userAgent"   VARCHAR(200),
    "ipHash"      VARCHAR(128),
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "lastSeenAt"  TIMESTAMPTZ(6),
    "expiresAt"   TIMESTAMPTZ(6) NOT NULL,
    "revokedAt"   TIMESTAMPTZ(6),
    CONSTRAINT "app_sessions_jtiHash_key" UNIQUE ("jtiHash")
);

CREATE INDEX IF NOT EXISTS "app_sessions_subjectId_subjectType_revokedAt_expiresAt_idx"
    ON "app_sessions" ("subjectId", "subjectType", "revokedAt", "expiresAt");

CREATE INDEX IF NOT EXISTS "app_sessions_expiresAt_idx"
    ON "app_sessions" ("expiresAt");

-- Audit trail. Only INSERT and SELECT are meaningful: a trigger rejects
-- UPDATE and DELETE, so an application bug or an operator error cannot rewrite
-- history. Retention is handled by archiving rows out of band, never by
-- deleting them in place.

CREATE TABLE IF NOT EXISTS "app_audit_log" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "actorId"     VARCHAR(128) NOT NULL,
    "actorEmail"  VARCHAR(320) NOT NULL,
    "actorName"   VARCHAR(160) NOT NULL,
    "action"      VARCHAR(120) NOT NULL,
    "targetType"  VARCHAR(32)  NOT NULL,
    "targetId"    VARCHAR(128) NOT NULL,
    "targetLabel" VARCHAR(200) NOT NULL,
    "detail"      VARCHAR(2000) NOT NULL,
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "app_audit_log_targetType_targetId_createdAt_idx"
    ON "app_audit_log" ("targetType", "targetId", "createdAt");

CREATE INDEX IF NOT EXISTS "app_audit_log_actorId_createdAt_idx"
    ON "app_audit_log" ("actorId", "createdAt");

CREATE INDEX IF NOT EXISTS "app_audit_log_createdAt_idx"
    ON "app_audit_log" ("createdAt");

CREATE OR REPLACE FUNCTION app_audit_log_append_only()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'app_audit_log is append-only: % is not permitted', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS app_audit_log_no_mutation ON "app_audit_log";

CREATE TRIGGER app_audit_log_no_mutation
    BEFORE UPDATE OR DELETE ON "app_audit_log"
    FOR EACH ROW EXECUTE FUNCTION app_audit_log_append_only();
