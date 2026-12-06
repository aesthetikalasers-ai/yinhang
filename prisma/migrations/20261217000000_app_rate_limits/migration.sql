-- Shared fixed-window counters (rate limiting).
--
-- The in-process Map only protects one instance; a serverless deployment runs
-- many, so sign-in and password-reset budgets live in this table instead. One
-- row per counter key: `count` is the number of attempts inside the window and
-- `reset_at` the moment the window ends.
--
-- The application also creates this table on first use, so applying the
-- migration is not strictly required — both paths are idempotent.

CREATE TABLE IF NOT EXISTS "app_rate_limits" (
    "key"      TEXT PRIMARY KEY,
    "count"    INTEGER NOT NULL DEFAULT 0,
    "reset_at" TIMESTAMPTZ NOT NULL
);

-- The maintenance job deletes expired windows; the index keeps that scan small.
CREATE INDEX IF NOT EXISTS "app_rate_limits_reset_at_idx"
    ON "app_rate_limits" ("reset_at");
