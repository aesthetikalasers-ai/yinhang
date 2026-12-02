-- Document store for the small JSON collections (support threads, transfer
-- approval queue, audit trail, per-client controls, valuation history).
--
-- These features keep a whole collection in one document. Before this table
-- existed they only worked on a writable filesystem, which a serverless host
-- does not provide. The application also creates this table on first use, so
-- applying the migration is not strictly required — doing both is safe because
-- every statement is idempotent.

CREATE TABLE IF NOT EXISTS "app_json_store" (
    "scope"      TEXT PRIMARY KEY,
    "payload"    JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
