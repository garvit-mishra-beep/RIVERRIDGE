# API_ERROR_CODES — Standardized Error Code Enumeration

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/04-api/API_ERROR_CODES.md`  
> **Requirement Traceability:** Section 13

---

## 1. System Error Code Catalog

| HTTP Status | Error Code Constant | User-Facing Safe Message |
|---|---|---|
| `400` | `VALIDATION_FAILED` | One or more input fields failed validation constraints. |
| `400` | `INVALID_CREDENTIALS` | The email or password entered is incorrect. |
| `401` | `UNAUTHENTICATED` | Authentication session is missing, invalid, or expired. |
| `403` | `FORBIDDEN` | You do not possess the required permissions for this action. |
| `403` | `LOOPBACK_REQUIRED` | Worker operational endpoints are restricted to local loopback access. |
| `404` | `NOT_FOUND` | The requested resource could not be found. |
| `409` | `INSUFFICIENT_STOCK` | Requested quantity exceeds available uncommitted stock in the pool. |
| `409` | `RESERVATION_EXPIRED` | The temporary checkout stock reservation has expired. |
| `409` | `IDEMPOTENCY_CONFLICT` | A request with this Idempotency-Key is already being processed. |
| `409` | `INVALID_STATE_TRANSITION` | The entity cannot transition from its current state to the target state. |
| `429` | `RATE_LIMIT_EXCEEDED` | Too many requests. Please slow down and try again shortly. |
| `500` | `INTERNAL_SERVER_ERROR` | An unexpected server error occurred. |
