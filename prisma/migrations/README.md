# Prisma Migration Directory

No database migration has been generated or applied yet. The Phase 2 schema is a reviewed starting model, not proof of a validated or deployed database.

When a disposable development PostgreSQL database is configured:

1. Install the pinned Prisma CLI/client versions from the project package manifest.
2. Run prisma format and prisma validate.
3. Generate the initial migration using prisma migrate dev --name init_core.
4. Review the generated SQL and add required PostgreSQL CHECK constraints, partial indexes, triggers, and restricted grants.
5. Apply the complete migration to a fresh disposable database.
6. Run integration tests for foreign keys, delete restrictions, role-seat invariant, transaction reversal, token single-use, and tenant/ownership query filters.
7. Commit the reviewed migration SQL.

Never generate or test migrations against production. Never put a production DATABASE_URL in this public repository.
