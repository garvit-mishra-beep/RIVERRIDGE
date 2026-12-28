# THREAT_MODEL — STRIDE Analysis & Attack Surface Mitigations

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/THREAT_MODEL.md`  
> **Requirement Traceability:** Section 14

---

## 1. STRIDE Threat Assessment

| Threat Category | Identified Risk | Architectural Mitigation | Residual Risk |
|---|---|---|---|
| **Spoofing** | Public LAN attacker attempts worker login. | Worker portal bound to `127.0.0.1`; API rejects non-loopback worker auth. | Host OS compromise. |
| **Tampering** | Customer modifies price or role in JSON payload. | Price/role derived strictly server-side; Zod strips unmapped fields. | None. |
| **Repudiation** | Worker denies performing stock adjustment or reset. | Immutable audit log captures worker ID, timestamp, and IP. | None. |
| **Info Disclosure** | Public API exposes cost price or supplier details. | Prisma queries use strict `select` projections for public DTOs. | None. |
| **Denial of Service**| Rapid-fire automated checkout requests exhaust DB pool. | In-memory token bucket rate limiting (10 req/min/IP). | Local demo scale. |
| **Elevation of Priv**| Customer calls `/api/v1/worker/finance`. | Backend guard inspects worker session cookie; customer cookie rejected with 403. | None. |
