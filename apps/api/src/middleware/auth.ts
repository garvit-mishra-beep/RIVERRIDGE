import { Request, Response, NextFunction } from 'express';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { createErrorResponse } from '@riverridge/utilities';
import { validateSession, ValidatedPrincipal } from '../lib/session';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Required to augment @types/express Request interface
  namespace Express {
    interface Request {
      customer?: NonNullable<ValidatedPrincipal['customer']> & { sessionId: string };
      worker?: NonNullable<ValidatedPrincipal['worker']> & { sessionId: string };
    }
  }
}

/**
 * Middleware requiring valid Customer session.
 * Rejects with 401 if missing/invalid, or 403 if deactivated.
 */
export async function requireCustomerAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const cookieValue = req.cookies?.[COOKIE_NAMES.CUSTOMER_SESSION];
  if (!cookieValue) {
    res.status(401).json(
      createErrorResponse('ERR_UNAUTHORIZED', 'Authentication required. Please log in.', {
        requestId: req.headers['x-request-id'] as string,
      })
    );
    return;
  }

  try {
    const principal = await validateSession(cookieValue, 'CUSTOMER');
    if (!principal || !principal.customer) {
      res.status(401).json(
        createErrorResponse('ERR_INVALID_SESSION', 'Session is invalid or has expired. Please log in again.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    if (principal.customer.status !== 'ACTIVE') {
      res.status(403).json(
        createErrorResponse('ERR_ACCOUNT_DISABLED', 'Account is disabled. Please contact support.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    req.customer = {
      ...principal.customer,
      sessionId: principal.sessionId,
    };
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Optional Customer Auth: Populates req.customer if valid session exists, otherwise proceeds as guest.
 */
export async function optionalCustomerAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const cookieValue = req.cookies?.[COOKIE_NAMES.CUSTOMER_SESSION];
  if (!cookieValue) {
    return next();
  }

  try {
    const principal = await validateSession(cookieValue, 'CUSTOMER');
    if (principal?.customer && principal.customer.status === 'ACTIVE') {
      req.customer = {
        ...principal.customer,
        sessionId: principal.sessionId,
      };
    }
    next();
  } catch {
    next();
  }
}

/**
 * Middleware requiring valid Worker session.
 * Rejects with 401 if missing/invalid, or 403 if deactivated.
 */
export async function requireWorkerAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const cookieValue = req.cookies?.[COOKIE_NAMES.WORKER_SESSION];
  if (!cookieValue) {
    res.status(401).json(
      createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required. Please log in.', {
        requestId: req.headers['x-request-id'] as string,
      })
    );
    return;
  }

  try {
    const principal = await validateSession(cookieValue, 'WORKER');
    if (!principal || !principal.worker) {
      res.status(401).json(
        createErrorResponse('ERR_INVALID_SESSION', 'Worker session is invalid or has expired. Please log in again.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    if (principal.worker.status !== 'ACTIVE') {
      res.status(403).json(
        createErrorResponse('ERR_ACCOUNT_DISABLED', 'Worker account is inactive or suspended.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    req.worker = {
      ...principal.worker,
      sessionId: principal.sessionId,
    };
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * RBAC Guard Middleware: Requires a specific permission token.
 * Workers with the 'OWNER' role bypass all permission checks.
 */
export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const worker = req.worker;
    if (!worker) {
      res.status(401).json(
        createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    const isOwner = worker.roles.some((r) => r.name === 'OWNER');
    if (isOwner) {
      return next();
    }

    if (!worker.permissions.includes(permissionCode)) {
      res.status(403).json(
        createErrorResponse('ERR_FORBIDDEN', `Forbidden: Missing required permission '${permissionCode}'.`, {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    next();
  };
}

/**
 * RBAC Guard Middleware: Requires any one of the specified permission tokens.
 * Workers with the 'OWNER' role bypass all permission checks.
 */
export function requireAnyPermission(permissionCodes: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const worker = req.worker;
    if (!worker) {
      res.status(401).json(
        createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    const isOwner = worker.roles.some((r) => r.name === 'OWNER');
    if (isOwner) {
      return next();
    }

    const hasAny = permissionCodes.some((code) => worker.permissions.includes(code));
    if (!hasAny) {
      res.status(403).json(
        createErrorResponse('ERR_FORBIDDEN', 'Forbidden: Insufficient permissions to access this resource.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    next();
  };
}

/**
 * RBAC Guard Middleware: Requires a specific role name (e.g. 'OWNER').
 */
export function requireRole(roleName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const worker = req.worker;
    if (!worker) {
      res.status(401).json(
        createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    const hasRole = worker.roles.some((r) => r.name === roleName);
    if (!hasRole) {
      res.status(403).json(
        createErrorResponse('ERR_FORBIDDEN', `Forbidden: Action requires '${roleName}' role.`, {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    next();
  };
}

/**
 * Convenience guard requiring the OWNER role.
 */
export const requireOwner = requireRole('OWNER');

/**
 * Resource Ownership Guard: Enforces that the authenticated customer
 * is accessing their own resource ID. Returns 404 to avoid enumeration.
 */
export function enforceCustomerOwnership(paramName = 'customerId') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const customer = req.customer;
    if (!customer) {
      res.status(401).json(
        createErrorResponse('ERR_UNAUTHORIZED', 'Authentication required.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    const requestedId = req.params[paramName];
    if (requestedId && requestedId !== customer.id) {
      res.status(404).json(
        createErrorResponse('ERR_NOT_FOUND', 'Resource not found.', {
          requestId: req.headers['x-request-id'] as string,
        })
      );
      return;
    }

    next();
  };
}
