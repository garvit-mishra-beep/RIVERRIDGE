import { Request, Response, NextFunction } from 'express';
import { WorkerAdminService } from './worker.admin.service';
import {
  workerCreateSchema,
  workerUpdateSchema,
  workerStatusSchema,
  adminResetPasswordSchema,
  roleCreateSchema,
  roleUpdateSchema,
  rolePermissionsUpdateSchema,
} from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

export class WorkerAdminController {
  constructor(private readonly service: WorkerAdminService = new WorkerAdminService()) {}

  listWorkers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = req.query.page ? Math.max(1, parseInt(req.query.page as string, 10)) : 1;
      const limit = req.query.limit ? Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10))) : 20;
      const status = req.query.status as string | undefined;
      const department = req.query.department as string | undefined;
      const search = req.query.search as string | undefined;

      const result = await this.service.listWorkers(page, limit, status, department, search);

      res.json(
        createSuccessResponse(result.workers, {
          requestId: req.headers['x-request-id'] as string,
          pagination: {
            page,
            limit,
            totalItems: result.totalItems,
            totalPages: result.totalPages,
            hasNextPage: page < result.totalPages,
            hasPrevPage: page > 1,
          },
        })
      );
    } catch (err) {
      next(err);
    }
  };

  getWorker = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const worker = await this.service.getWorker(id);
      if (!worker) {
        res.status(404).json(
          createErrorResponse('ERR_WORKER_NOT_FOUND', `Worker '${id}' not found.`, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      res.json(createSuccessResponse(worker, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  createWorker = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = workerCreateSchema.parse(req.body);
      const creatorId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const created = await this.service.createWorker(input, creatorId, ip, userAgent);

      res.status(201).json(
        createSuccessResponse(created, { requestId: req.headers['x-request-id'] as string })
      );
    } catch (err: any) {
      if (err.code === 'ERR_DUPLICATE_WORKER') {
        res.status(409).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  updateWorker = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const input = workerUpdateSchema.parse(req.body);
      const updaterId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const updated = await this.service.updateWorker(id, input, updaterId, ip, userAgent);

      res.json(createSuccessResponse(updated, { requestId: req.headers['x-request-id'] as string }));
    } catch (err: any) {
      if (err.code === 'ERR_LAST_OWNER_PROTECTION') {
        res.status(400).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      if (err.code === 'ERR_NOT_FOUND') {
        res.status(404).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  updateWorkerStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const input = workerStatusSchema.parse(req.body);
      const updaterId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const updated = await this.service.updateWorkerStatus(id, input.status, updaterId, ip, userAgent);

      res.json(createSuccessResponse(updated, { requestId: req.headers['x-request-id'] as string }));
    } catch (err: any) {
      if (err.code === 'ERR_LAST_OWNER_PROTECTION') {
        res.status(400).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      if (err.code === 'ERR_NOT_FOUND') {
        res.status(404).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  adminResetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const input = adminResetPasswordSchema.parse(req.body);
      const adminId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await this.service.adminResetPassword(id, input.newPassword, adminId, ip, userAgent);

      res.json(
        createSuccessResponse(
          { message: 'Worker credentials reset successfully. All active sessions revoked.' },
          { requestId: req.headers['x-request-id'] as string }
        )
      );
    } catch (err: any) {
      if (err.code === 'ERR_NOT_FOUND') {
        res.status(404).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      if (err.code === 'ERR_INVALID_PASSWORD_COMPLEXITY') {
        res.status(400).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  revokeWorkerSessions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const adminId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const count = await this.service.revokeWorkerSessions(id, adminId, ip, userAgent);

      res.json(
        createSuccessResponse(
          { message: `Successfully revoked ${count} active session(s).`, count },
          { requestId: req.headers['x-request-id'] as string }
        )
      );
    } catch (err) {
      next(err);
    }
  };

  listRoles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const roles = await this.service.listRoles();
      res.json(createSuccessResponse(roles, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  createRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = roleCreateSchema.parse(req.body);
      const adminId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const created = await this.service.createRole(input, adminId, ip, userAgent);

      res.status(201).json(createSuccessResponse(created, { requestId: req.headers['x-request-id'] as string }));
    } catch (err: any) {
      if (err.code === 'ERR_DUPLICATE_ROLE') {
        res.status(409).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  updateRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const input = roleUpdateSchema.parse(req.body);
      const adminId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const updated = await this.service.updateRole(id, input, adminId, ip, userAgent);

      res.json(createSuccessResponse(updated, { requestId: req.headers['x-request-id'] as string }));
    } catch (err: any) {
      if (err.code === 'ERR_SYSTEM_ROLE_IMMUTABLE') {
        res.status(400).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      if (err.code === 'ERR_NOT_FOUND') {
        res.status(404).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  updateRolePermissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const input = rolePermissionsUpdateSchema.parse(req.body);
      const adminId = req.worker!.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const updated = await this.service.updateRolePermissions(id, input.permissionIds, adminId, ip, userAgent);

      res.json(createSuccessResponse(updated, { requestId: req.headers['x-request-id'] as string }));
    } catch (err: any) {
      if (err.code === 'ERR_OWNER_PERMISSIONS_IMMUTABLE') {
        res.status(400).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      if (err.code === 'ERR_NOT_FOUND') {
        res.status(404).json(
          createErrorResponse(err.code, err.message, { requestId: req.headers['x-request-id'] as string })
        );
        return;
      }
      next(err);
    }
  };

  listPermissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const permissions = await this.service.listPermissions();
      res.json(createSuccessResponse(permissions, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };
}
