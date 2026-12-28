import { Request, Response, NextFunction } from 'express';
import { CustomerAuthService } from './customer.auth.service';
import {
  customerRegisterSchema,
  customerLoginSchema,
  passwordChangeSchema,
} from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getCustomerCookieOptions } from '../../lib/session';

export class CustomerAuthController {
  constructor(private readonly service: CustomerAuthService = new CustomerAuthService()) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = customerRegisterSchema.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const { customer, signedCookie, expiresAt } = await this.service.register(input, ip, userAgent);

      res.cookie(COOKIE_NAMES.CUSTOMER_SESSION, signedCookie, getCustomerCookieOptions(expiresAt));

      res.status(201).json(
        createSuccessResponse(customer, {
          requestId: req.headers['x-request-id'] as string,
        })
      );
    } catch (err: any) {
      if (err.code === 'ERR_DUPLICATE_EMAIL') {
        res.status(409).json(
          createErrorResponse(err.code, err.message, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      if (err.code === 'ERR_INVALID_PASSWORD_COMPLEXITY') {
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

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = customerLoginSchema.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const { customer, signedCookie, expiresAt } = await this.service.login(input, ip, userAgent);

      res.cookie(COOKIE_NAMES.CUSTOMER_SESSION, signedCookie, getCustomerCookieOptions(expiresAt));

      res.json(
        createSuccessResponse(customer, {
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
      const cookieValue = req.cookies?.[COOKIE_NAMES.CUSTOMER_SESSION];
      const customerId = req.customer?.id;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await this.service.logout(cookieValue, customerId, ip, userAgent);

      res.clearCookie(COOKIE_NAMES.CUSTOMER_SESSION, { path: '/' });

      res.json(
        createSuccessResponse(
          { message: 'Logged out successfully.' },
          { requestId: req.headers['x-request-id'] as string }
        )
      );
    } catch (err) {
      next(err);
    }
  };

  getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customer = req.customer;
      if (!customer) {
        res.status(401).json(
          createErrorResponse('ERR_UNAUTHORIZED', 'Authentication required.', {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }

      res.json(
        createSuccessResponse(
          {
            id: customer.id,
            email: customer.email,
            firstName: customer.firstName,
            lastName: customer.lastName,
            phone: customer.phone,
            status: customer.status,
            isVerified: customer.isVerified,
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
      const customerId = req.customer!.id;
      const input = passwordChangeSchema.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await this.service.changePassword(customerId, input, ip, userAgent);

      res.clearCookie(COOKIE_NAMES.CUSTOMER_SESSION, { path: '/' });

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
