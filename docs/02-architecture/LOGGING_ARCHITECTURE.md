# LOGGING_ARCHITECTURE — Structured Logging, Correlation & Redaction

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/LOGGING_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-014, Section 8.3

---

## 1. Structured Logging Engine (Pino)

The backend incorporates **Pino** as its high-performance, asynchronous JSON structured logging framework. Every log entry is output as a machine-readable JSON line containing standard context metadata:

```json
{
  "level": 30,
  "time": 1795610400000,
  "pid": 14208,
  "hostname": "RIVERRIDGE-HOST",
  "reqId": "req_01HJ8W8Z1Q9PZ",
  "actorId": "usr_c_0842",
  "actorType": "CUSTOMER",
  "module": "checkout",
  "msg": "Order #RR-1042 successfully placed and stock committed",
  "orderId": "ord_01HJ8W8Z1Q9PZ",
  "totalAmount": 349000
}
```

---

## 2. Request Correlation & Context Propagation

1. **Correlation IDs (`reqId`)**: The request logger middleware automatically inspects incoming requests for an `X-Request-Id` header. If missing, it generates a unique ID (using timestamped nanoid).
2. **Response Header Binding**: The `requestId` is echoed back in the response headers (`X-Request-Id`) and embedded in all standard API error envelopes.
3. **Structured Log Levels**:
   - `trace` / `debug`: Verbose SQL queries and internal state calculations (disabled in production demo mode).
   - `info`: Routine business events (user logins, order placement, work order stage advances).
   - `warn`: Recoverable operational warnings (payment simulation retry, stock low-water mark reached).
   - `error`: Handled domain exceptions (validation failures, insufficient stock conflicts).
   - `fatal`: Unhandled server panics or database connection failures.

---

## 3. Mandatory PII & Credential Redaction

The Pino logger is preconfigured with automatic redaction paths to prevent sensitive data leaks:
- `req.headers.cookie`
- `req.headers.authorization`
- `req.body.password`
- `req.body.confirmPassword`
- `req.body.cardNumber`
- `req.body.cvv`
- `req.body.upiPin`
