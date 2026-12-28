import { Request, Response, NextFunction } from 'express';
import { WorkerAuthService } from './worker.auth.service';
import { workerLoginSchema, passwordChangeSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getWorkerCookieOptions } from '../../lib/session';

export class WorkerAuthController {
  constructor(private readonly service: WorkerAuthService = new WorkerAuthService()) {}

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = workerLoginSchema.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const { worker, signedCookie, expiresAt } = await this.service.login(input, ip, userAgent);

      res.cookie(COOKIE_NAMES.WORKER_SESSION, signedCookie, getWorkerCookieOptions(expiresAt));

      res.json(
        createSuccessResponse(worker, {
          requestId: req.headers['x-request-id'] as string,
        })
      );
    } catch (err: any) {
      if (err.code === 'ERR_INVALID_CREDENTIALS') {
        res.status(401).json(
          createErrorResponse(err.code, err.message, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      if (err.code === 'ERR_ACCOUNT_DISABLED') {
        res.status(403).json(
          createErrorResponse(err.code, err.message, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      next(err);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cookieValue = req.cookies?.[COOKIE_NAMES.WORKER_SESSION];
      const workerId = req.worker?.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await this.service.logout(cookieValue, workerId, ip, userAgent);

      res.clearCookie(COOKIE_NAMES.WORKER_SESSION, { path: '/' });

      res.json(
        createSuccessResponse(
          { message: 'Worker session terminated successfully.' },
          { requestId: req.headers['x-request-id'] as string }
        )
      );
    } catch (err) {
      next(err);
    }
  };

  getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(
          createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.', {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }

      res.json(
        createSuccessResponse(
          {
            id: worker.id,
            employeeCode: worker.employeeCode,
            email: worker.email,
            fullName: worker.fullName,
            department: worker.department,
            status: worker.status,
            roles: worker.roles,
            permissions: worker.permissions,
          },
          { requestId: req.headers['x-request-id'] as string }
        )
      );
    } catch (err) {
      next(err);
    }
  };

  changePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const workerId = req.worker!.id;
      const input = passwordChangeSchema.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await this.service.changePassword(workerId, input, ip, userAgent);

      res.clearCookie(COOKIE_NAMES.WORKER_SESSION, { path: '/' });

      res.json(
        createSuccessResponse(
          { message: 'Password changed successfully. Please log in again.' },
          { requestId: req.headers['x-request-id'] as string }
        )
      );
    } catch (err: any) {
      if (err.code === 'ERR_INVALID_PASSWORD' || err.code === 'ERR_INVALID_PASSWORD_COMPLEXITY') {
        res.status(400).json(
          createErrorResponse(err.code, err.message, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      next(err);
    }
  };
}
