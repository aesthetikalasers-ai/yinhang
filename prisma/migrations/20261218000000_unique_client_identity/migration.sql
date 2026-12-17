-- Resolve any existing collisions manually. Never merge customer records.
BEGIN;
CREATE UNIQUE INDEX app_accounts_email_normalized ON app_accounts (lower(btrim(email)));
CREATE UNIQUE INDEX app_accounts_name_normalized ON app_accounts (lower(btrim("displayName")));
COMMIT;
