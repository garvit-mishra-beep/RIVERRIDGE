# WORKER_AUTHENTICATION — Loopback Login, Session Revocation & Guards

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/07-worker/WORKER_AUTHENTICATION.md`  
> **Requirement Traceability:** DEC-002, DEC-016, SEC-001

---

## 1. Worker Authentication Safeguards

- **Strict Loopback Binding**: The worker authentication endpoint (`POST /api/v1/worker/auth/login`) rejects any request where `req.ip` is not `127.0.0.1` or `::1`.
- **Separate Session Namespace**: Uses cookie `rr_wrk_sid`. It is cryptographically distinct from customer cookies and cannot authenticate customer endpoints.
- **Immediate Session Revocation**: When an administrator deactivates a worker or alters their role, all active sessions for that worker ID are deleted immediately from the `sessions` table.
