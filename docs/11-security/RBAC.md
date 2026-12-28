# RBAC — Role-Based Access Control Implementation

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/11-security/RBAC.md`  
> **Requirement Traceability:** DEC-016, Section 3.2

---

## 1. Permission Evaluation Middleware

```typescript
export function requirePermission(permission: PermissionToken) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const worker = req.worker;
    if (!worker) return res.status(401).json({ success: false, error: { code: 'UNAUTHENTICATED' } });
    if (worker.role.name === 'OWNER') return next(); // Owner has universal bypass
    const hasPerm = worker.role.permissions.some(p => p.token === permission);
    if (!hasPerm) return res.status(403).json({ success: false, error: { code: 'FORBIDDEN' } });
    next();
  };
}
```
