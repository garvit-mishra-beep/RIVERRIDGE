# ERROR_HANDLING — Global Error Envelopes, Hierarchy & Codes

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/ERROR_HANDLING.md`  
> **Requirement Traceability:** DEC-014, Section 10.2

---

## 1. Standardized API Response Envelopes

All API endpoints return responses encapsulated in one of two standardized JSON envelopes:

### 1.1 Success Response Envelope (`ApiResponse<T>`)
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-11-25T12:30:00.000Z",
    "requestId": "req_01HJ8W8Z1Q9PZ",
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 60,
      "totalPages": 3
    }
  }
}
```

### 1.2 Error Response Envelope (`ApiErrorResponse`)
```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Only 2 units of SKU SH-OXF-WHT-M are available in the requested pool.",
    "details": [
      {
        "field": "items[0].quantity",
        "issue": "Requested 5 units, available: 2"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-11-25T12:30:00.000Z",
    "requestId": "req_01HJ8W8Z1Q9PZ"
  }
}
```

---

## 2. Domain Exception Hierarchy

All domain exceptions inherit from the base `AppError` class:

```text
AppError (statusCode, code, message, details)
├── ValidationError (400, "VALIDATION_FAILED")
├── AuthenticationError (401, "UNAUTHENTICATED")
├── ForbiddenError (403, "FORBIDDEN")
├── NotFoundError (404, "NOT_FOUND")
├── ConflictError (409, "CONFLICT")
│   ├── InsufficientStockError (409, "INSUFFICIENT_STOCK")
│   ├── IdempotencyConflictError (409, "IDEMPOTENCY_CONFLICT")
│   └── InvalidStateTransitionError (409, "INVALID_STATE_TRANSITION")
├── RateLimitExceededError (429, "RATE_LIMIT_EXCEEDED")
└── InternalServerError (500, "INTERNAL_SERVER_ERROR")
```

---

## 3. Global Exception Handler Rules

- **Zero Stack Trace Leaks**: Raw JavaScript stack traces and database internal errors are logged securely to Pino with a `requestId` but are **NEVER** returned in client HTTP response bodies.
- **Client Safety**: In production mode, any unhandled 500 error returns a generic user-friendly message: `"An unexpected server error occurred. Please quote Request ID req_xxx to support."`
