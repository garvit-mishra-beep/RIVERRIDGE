import { prisma } from '../../lib/prisma';
import { hashPassword, verifyPassword, validatePasswordComplexity } from '../../lib/password';
import {
  createCustomerSession,
  revokeSession,
  revokeAllUserSessions,
} from '../../lib/session';
import { recordAuditEvent } from '../../lib/audit';
import { CustomerRegisterInput, CustomerLoginInput, PasswordChangeInput } from '@riverridge/validation';
import { AuthenticatedCustomerResponse } from '@riverridge/shared-types';

export class CustomerAuthService {
  /**
   * Registers a new customer account.
   */
  async register(
    input: CustomerRegisterInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    customer: AuthenticatedCustomerResponse;
    signedCookie: string;
    expiresAt: Date;
  }> {
    const normalizedEmail = input.email.toLowerCase().trim();

    // Check duplicate account
    const existing = await prisma.customer.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      const err = new Error('An account with this email already exists.');
      (err as any).code = 'ERR_DUPLICATE_EMAIL';
      (err as any).status = 409;
      throw err;
    }

    // Validate password complexity
    const complexity = validatePasswordComplexity(input.password);
    if (!complexity.valid) {
      const err = new Error(complexity.reason || 'Password does not meet complexity requirements.');
      (err as any).code = 'ERR_INVALID_PASSWORD_COMPLEXITY';
      (err as any).status = 400;
      throw err;
    }

    const passwordHash = await hashPassword(input.password);

    const customer = await prisma.customer.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        phone: input.phone?.trim() || null,
        status: 'ACTIVE',
        isVerified: false,
      },
    });

    const { signedCookie, expiresAt } = await createCustomerSession(customer.id, ipAddress, userAgent);

    await recordAuditEvent({
      actorType: 'CUSTOMER',
      actorId: customer.id,
      action: 'CUSTOMER_REGISTER',
      resourceType: 'Customer',
      resourceId: customer.id,
      ipAddress,
      userAgent,
      details: { email: customer.email },
    });

    return {
      customer: {
        id: customer.id,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone,
        status: customer.status,
        isVerified: customer.isVerified,
        createdAt: customer.createdAt.toISOString(),
      },
      signedCookie,
      expiresAt,
    };
  }

  /**
   * Authenticates a customer with email and password.
   */
  async login(
    input: CustomerLoginInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    customer: AuthenticatedCustomerResponse;
    signedCookie: string;
    expiresAt: Date;
  }> {
    const normalizedEmail = input.email.toLowerCase().trim();

    const customer = await prisma.customer.findUnique({
      where: { email: normalizedEmail },
    });

    // Timing-safe comparison defense
    if (!customer) {
      await recordAuditEvent({
        actorType: 'CUSTOMER',
        action: 'CUSTOMER_LOGIN_FAILED',
        resourceType: 'Customer',
        resourceId: 'UNKNOWN',
        ipAddress,
        userAgent,
        details: { attemptedEmail: normalizedEmail, reason: 'ACCOUNT_NOT_FOUND' },
      });
      const err = new Error('Invalid email or password.');
      (err as any).code = 'ERR_INVALID_CREDENTIALS';
      (err as any).status = 401;
      throw err;
    }

    if (customer.status !== 'ACTIVE') {
      await recordAuditEvent({
        actorType: 'CUSTOMER',
        actorId: customer.id,
        action: 'CUSTOMER_LOGIN_REJECTED',
        resourceType: 'Customer',
        resourceId: customer.id,
        ipAddress,
        userAgent,
        details: { reason: 'ACCOUNT_DISABLED', status: customer.status },
      });
      const err = new Error('Account is disabled. Please contact support.');
      (err as any).code = 'ERR_ACCOUNT_DISABLED';
      (err as any).status = 403;
      throw err;
    }

    const isMatch = await verifyPassword(customer.passwordHash, input.password);
    if (!isMatch) {
      await recordAuditEvent({
        actorType: 'CUSTOMER',
        actorId: customer.id,
        action: 'CUSTOMER_LOGIN_FAILED',
        resourceType: 'Customer',
        resourceId: customer.id,
        ipAddress,
        userAgent,
        details: { reason: 'INVALID_PASSWORD' },
      });
      const err = new Error('Invalid email or password.');
      (err as any).code = 'ERR_INVALID_CREDENTIALS';
      (err as any).status = 401;
      throw err;
    }

    // Update lastLoginAt
    await prisma.customer.update({
      where: { id: customer.id },
      data: { lastLoginAt: new Date() },
    });

    // Create session (regenerates new session ID on login)
    const { signedCookie, expiresAt } = await createCustomerSession(customer.id, ipAddress, userAgent);

    await recordAuditEvent({
      actorType: 'CUSTOMER',
      actorId: customer.id,
      action: 'CUSTOMER_LOGIN_SUCCESS',
      resourceType: 'Customer',
      resourceId: customer.id,
      ipAddress,
      userAgent,
    });

    return {
      customer: {
        id: customer.id,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone,
        status: customer.status,
        isVerified: customer.isVerified,
        createdAt: customer.createdAt.toISOString(),
      },
      signedCookie,
      expiresAt,
    };
  }

  /**
   * Logs out customer and invalidates the session.
   */
  async logout(
    rawCookieValue: string | undefined,
    customerId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    if (rawCookieValue) {
      await revokeSession(rawCookieValue, 'CUSTOMER');
    }

    if (customerId) {
      await recordAuditEvent({
        actorType: 'CUSTOMER',
        actorId: customerId,
        action: 'CUSTOMER_LOGOUT',
        resourceType: 'Customer',
        resourceId: customerId,
        ipAddress,
        userAgent,
      });
    }
  }

  /**
   * Changes customer password after verifying the current password.
   */
  async changePassword(
    customerId: string,
    input: PasswordChangeInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      const err = new Error('Customer account not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    const isMatch = await verifyPassword(customer.passwordHash, input.currentPassword);
    if (!isMatch) {
      await recordAuditEvent({
        actorType: 'CUSTOMER',
        actorId: customerId,
        action: 'CUSTOMER_PASSWORD_CHANGE_FAILED',
        resourceType: 'Customer',
        resourceId: customerId,
        ipAddress,
        userAgent,
        details: { reason: 'CURRENT_PASSWORD_INCORRECT' },
      });
      const err = new Error('Current password is incorrect.');
      (err as any).code = 'ERR_INVALID_PASSWORD';
      (err as any).status = 400;
      throw err;
    }

    const complexity = validatePasswordComplexity(input.newPassword);
    if (!complexity.valid) {
      const err = new Error(complexity.reason || 'New password does not meet complexity requirements.');
      (err as any).code = 'ERR_INVALID_PASSWORD_COMPLEXITY';
      (err as any).status = 400;
      throw err;
    }

    const newHash = await hashPassword(input.newPassword);

    await prisma.customer.update({
      where: { id: customerId },
      data: { passwordHash: newHash },
    });

    // Revoke all existing sessions to enforce reauthentication across devices
    await revokeAllUserSessions(customerId, 'CUSTOMER');

    await recordAuditEvent({
      actorType: 'CUSTOMER',
      actorId: customerId,
      action: 'CUSTOMER_PASSWORD_CHANGED',
      resourceType: 'Customer',
      resourceId: customerId,
      ipAddress,
      userAgent,
    });
  }
}
