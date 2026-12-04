-- The client relationship owner is now a dedicated support agent (专属客服).
-- Existing assignments are preserved by renaming the column in place.
ALTER TABLE "app_accounts" RENAME COLUMN "advisor" TO "support_agent";
