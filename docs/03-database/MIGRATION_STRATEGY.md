# MIGRATION_STRATEGY — Prisma Migrations, Forward-Only & Rollbacks

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/MIGRATION_STRATEGY.md`  
> **Requirement Traceability:** DEC-014, Section 12

---

## 1. Migration Protocol

1. **Authoritative Location**: All Prisma migrations reside under `database/prisma/migrations/`.
2. **Forward-Only Migrations**: Schema alterations are strictly forward-moving using `prisma migrate dev --name <migration_name>` during development.
3. **Zero Data Destruction**: In production-like environments, columns are deprecated rather than dropped immediately to avoid breaking running services.
4. **Separate Test Database**: Unit and integration test suites execute against a dedicated PostgreSQL database (`riverridge_test`), completely isolated from the demo database (`riverridge_demo`).
