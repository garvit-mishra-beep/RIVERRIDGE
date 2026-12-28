# POSTGRESQL_SETUP — Local PostgreSQL 16 Installation & Config

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/15-deployment/POSTGRESQL_SETUP.md`  
> **Requirement Traceability:** DEC-020, Section 10.4

---

## 1. Setup Instructions

1. Install PostgreSQL 16 for Windows.
2. Initialize database cluster with UTF-8 encoding.
3. Create demonstration and test databases:
   ```sql
   CREATE USER riverridge_user WITH PASSWORD 'local_demo_pass_2026';
   CREATE DATABASE riverridge_demo OWNER riverridge_user;
   CREATE DATABASE riverridge_test OWNER riverridge_user;
   ```
