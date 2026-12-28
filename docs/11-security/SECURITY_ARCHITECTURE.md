# SECURITY_ARCHITECTURE — Principles, Defense-in-Depth & Boundaries

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/11-security/SECURITY_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-002, DEC-014, DEC-015, DEC-016, SEC-001, SEC-002

---

## 1. Defense-in-Depth Framework

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              DEFENSE-IN-DEPTH LAYERS                                   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Layer 1: Network Ingress (Loopback 127.0.0.1 Binding for Worker & Backend)             │
│ Layer 2: HTTP Security Headers (Helmet, CSP, HSTS, X-Frame-Options)                    │
│ Layer 3: Application BFF Proxies (Route Allowlists, Cookie Scoping & Stripping)        │
│ Layer 4: Session Isolation (Separate Namespaces: rr_cus_sid vs rr_wrk_sid)             │
│ Layer 5: Role-Based Access Control (RBAC Module/Action Permission Guards)              │
│ Layer 6: CSRF Double-Submit Protection & Token-Bucket Rate Limiting                    │
│ Layer 7: Input Validation (Zod Schemas on 100% of API Endpoints)                       │
│ Layer 8: Database Integrity (Foreign Keys, CHECK Constraints, Row Locks)               │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Phase 05 Identity & Authentication Architecture

### 2.1 Dual Persistent Server-Side Sessions
All authenticated state is persisted exclusively in the PostgreSQL `sessions` table. Client browsers hold only a cryptographically signed cookie:
- **Customer Cookie**: `rr_cus_sid` (Signed with `CUSTOMER_SESSION_SECRET`, scoped to audience `'CUSTOMER'`).
- **Worker Cookie**: `rr_wrk_sid` (Signed with `WORKER_SESSION_SECRET`, scoped to audience `'WORKER'`).
- **Cookie Security Attributes**: `HttpOnly`, `SameSite=Lax`, `Path=/`, and Host-restricted.
- **Session Lifecycles**:
  - Customer: 7-day rolling TTL. Extended automatically when remaining TTL < 2 days upon authenticated requests.
  - Worker: Strict 8-hour shift TTL. Never extended automatically; expires precisely at shift end.
- **Cross-Audience Rejection**: The session manager strictly validates `session.audience === expectedAudience`. Injecting a customer session into worker routes returns `401 ERR_UNAUTHORIZED` (`Invalid or expired worker session`).

### 2.2 Password Security & Argon2id Parameters
Passwords are never stored in plaintext or reversible formats. RIVERRIDGE enforces Argon2id hashing with OWASP-recommended parameters:
- **Algorithm**: `Argon2id` (v=19)
- **Memory Cost (`m`)**: 65,536 KiB (64 MiB)
- **Time Cost (`t`)**: 3 iterations
- **Parallelism (`p`)**: 4 threads
- **Complexity Validation**: Minimum 8 characters, at least 1 uppercase letter, 1 lowercase letter, 1 numeric digit, and 1 special symbol (`@$!%*?&#^()_-+=`).

### 2.3 CSRF Double-Submit Token Pattern
State-mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) require double-submit token verification:
- Server sets an un-signed `rr_csrf_token` cookie via `GET /api/v1/public/csrf-token`.
- Client transmits token in request header `X-CSRF-Token`.
- Server validates exact equality between cookie and header value.
- Origin and Referer headers must match the trusted host allowlist (`127.0.0.1` on authorized ports).

### 2.4 Token-Bucket Sliding Rate Limiting
To prevent brute-force credential stuffing and denial-of-service attempts:
- Sensitive auth endpoints (`/login`, `/register`, `/password`) enforce a strict token-bucket limiter allowing **10 requests per minute** per client IP.
- General API endpoints enforce a bucket of **120 requests per minute**.
- Exhausted buckets respond with `429 Too Many Requests` (`ERR_RATE_LIMITED`).

### 2.5 Role-Based Access Control (RBAC) Engine
Workers are assigned roles (e.g. `OWNER`, `PLANT_MANAGER`, `STORE_MANAGER`, `WAREHOUSE_SUPERVISOR`, `QUALITY_INSPECTOR`, `OPERATOR`). Each role maps to a discrete set of granular permissions:
- `requireWorkerAuth`: Extracts and validates the worker session, attaching identity, roles, and assigned permissions.
- `requirePermission(code)`: Verifies presence of the explicit permission code. Returns `403 ERR_FORBIDDEN` if missing.
- `requireAnyPermission(codes[])`: Verifies at least one matching permission from the provided list.
- **Last-Active-Owner Protection**: The system strictly prevents deactivating or suspending the last active worker possessing the `OWNER` role, rejecting changes with `400 ERR_LAST_OWNER_PROTECTION`.

### 2.6 Immutable Security Audit Logging
Sensitive authentication, worker management, and permission mutations write immutable records to the `audit_logs` table:
- Captured metadata: `actorId`, `actorType` (`CUSTOMER` | `WORKER`), `action`, `resourceType`, `resourceId`, `ipAddress`, `userAgent`, `metadata` (JSONB), `createdAt`.
- **Automated Credential Redaction**: All request bodies and metadata pass through recursive key sanitization that strips `password`, `token`, `secret`, `hash`, `authorization`, and `cookie` fields before writing to the database.

### 2.7 4-Tier Network Barrier & BFF Proxy Isolation
1. **Network Interface**: Express API (`127.0.0.1:5000`) and Worker Portal (`127.0.0.1:3001`) bind strictly to loopback. Only Storefront (`0.0.0.0:3000`) binds to all interfaces.
2. **Reverse Proxy Allowlist**:
   - Storefront BFF Proxy forwards only `/api/v1/public/*` and `/api/v1/customer/*`. Rejects any `/api/v1/worker/*` access with `403 Forbidden`.
   - Worker BFF Proxy forwards only `/api/v1/public/*` and `/api/v1/worker/*`. Rejects any `/api/v1/customer/*` routes with `403 Forbidden` and sanitizes customer cookies (`rr_cus_sid`).
3. **CORS Enforcement**: Cross-Origin requests from unauthorized origins are rejected with `403 ERR_CORS_FORBIDDEN`.
4. **Host Header Validation**: Express validates the `Host` header against an approved whitelist (`127.0.0.1`, `localhost`), rejecting DNS rebinding attacks.
