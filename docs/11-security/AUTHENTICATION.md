# AUTHENTICATION — Server-Side Sessions & Argon2id Hashing

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/AUTHENTICATION.md`  
> **Requirement Traceability:** DEC-014, Section 3.1, Section 3.2

---

## 1. Password & Session Security

- **Argon2id Parameters**: `memoryCost = 65536` (64 MB), `timeCost = 3`, `parallelism = 4`.
- **Session Tokens**: 256-bit cryptographically secure random tokens generated via `crypto.randomBytes(32)`.
