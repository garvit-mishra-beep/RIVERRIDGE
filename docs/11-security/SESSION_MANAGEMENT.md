# SESSION_MANAGEMENT — Dual Namespaces, Port Isolation & Audience Validation

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/11-security/SESSION_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-001, DEC-002, SEC-001, Section 3.3, Section 5

---

## 1. Port-Sharing Cookie Vulnerability & Architectural Defense

### The Browser Cookie Boundary Flaw (RFC 6265)
In standard browser specifications (RFC 6265), HTTP cookies are scoped by **Domain and Path, but NOT by Port Number**. 

If the Customer Storefront runs on `http://127.0.0.1:3000` and the Worker Portal runs on `http://127.0.0.1:3001`, both applications share the `127.0.0.1` domain. If both applications simply set a generic session cookie named `session_id`, the cookies would collide, and a customer session could inadvertently be transmitted to the worker portal.

### The 4-Tier Session Isolation Solution

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              4-TIER SESSION ISOLATION ENGINE                           │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Tier 1: Independent Cookie Names (`rr_cus_sid` vs `rr_wrk_sid`)                        │
│ Tier 2: Separate Cryptographic Signing Secrets (`SECRET_CUSTOMER` vs `SECRET_WORKER`)  │
│ Tier 3: Database Session Audience Binding (`audience = 'CUSTOMER'` vs `'WORKER'`)       │
│ Tier 4: Ingress Context Enforcement (Customer proxy strips worker cookies and vice-versa│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

1. **Independent Cookie Names**:
   - Customer Storefront: `rr_cus_sid`
   - Worker Portal: `rr_wrk_sid`
2. **Independent Cryptographic Secrets**:
   - Customer session tokens are signed using `SESSION_SECRET_CUSTOMER`.
   - Worker session tokens are signed using `SESSION_SECRET_WORKER`.
   - If an attacker tampers with or passes `rr_cus_sid` to a worker endpoint, cryptographic signature verification fails immediately.
3. **Database Session Audience Binding**:
   - Every row in the `sessions` table contains an `audience` enum:
     ```sql
     CREATE TYPE session_audience AS ENUM ('CUSTOMER', 'WORKER');
     ALTER TABLE sessions ADD COLUMN audience session_audience NOT NULL;
     ```
   - When the Express worker authentication guard runs, it executes:
     ```typescript
     if (session.audience !== 'WORKER') {
       logger.warn({ reqId, sessionId: session.id }, 'Session audience mismatch rejected');
       return res.status(403).json({
         success: false,
         error: { code: 'FORBIDDEN', message: 'Customer sessions cannot authorize worker endpoints.' }
       });
     }
     ```
4. **Proxy Cookie Stripping**:
   - The Storefront BFF proxy unconditionally removes any `rr_wrk_sid` header from incoming requests.
   - The Worker BFF proxy unconditionally removes any `rr_cus_sid` header.

---

## 2. Session Lifecycle & Invalidation Protocols

- **Session Inactivity Timeout**:
  - Customer Session: 7 days rolling expiration.
  - Worker Session: 8 hours strict expiration (coincides with factory shift duration).
- **Session Rotation**:
  - Upon successful authentication (login), a brand-new session ID is generated using 256-bit cryptographically secure random bytes (`crypto.randomBytes(32)`), and the previous unauthenticated session record is deleted. This completely prevents session fixation attacks.
- **Immediate Revocation on Worker Deactivation**:
  - When an administrator deactivates a worker (`is_active = false`) or alters their assigned role, a PostgreSQL trigger or service transaction executes:
    ```sql
    DELETE FROM sessions WHERE user_id = :worker_id AND audience = 'WORKER';
    ```
  - All existing active sessions for that worker are revoked instantly across all browsers.
