# ENVIRONMENT_VARIABLES — Schema Configuration & Local Secrets

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/13-development/ENVIRONMENT_VARIABLES.md`  
> **Requirement Traceability:** Section 10.4

---

## 1. Template `.env.example` Specification

```bash
# Server Port Configuration
PORT_STOREFRONT=3000
PORT_WORKER_PORTAL=3001
PORT_API=5000

# Database Configuration (PostgreSQL 16)
DATABASE_URL="postgresql://riverridge_user:local_demo_pass_2026@127.0.0.1:5432/riverridge_demo?schema=public"
TEST_DATABASE_URL="postgresql://riverridge_user:local_demo_pass_2026@127.0.0.1:5432/riverridge_test?schema=public"

# Session Secrets (256-bit Hex)
SESSION_SECRET_CUSTOMER="local_dev_secret_customer_session_key_256bit_minimum"
SESSION_SECRET_WORKER="local_dev_secret_worker_session_key_256bit_minimum"
CSRF_SECRET="local_dev_secret_csrf_protection_key_256bit_minimum"

# Environment Flags
NODE_ENV="development"
DEMO_MODE="true"
```
