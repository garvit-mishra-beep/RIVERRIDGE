import { argon2id, hash as argonHash, verify as argonVerify, HashOptions } from 'argon2';

/**
 * Argon2id configuration per RIVERRIDGE Phase 05 specification:
 * Memory cost: 64 MB (65,536 KiB)
 * Time cost (iterations): 3
 * Parallelism: 4
 */
export const ARGON2_OPTIONS: HashOptions = {
  type: argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
};

/**
 * Hashes a plaintext password using Argon2id with a cryptographically secure salt.
 */
export async function hashPassword(plaintext: string): Promise<string> {
  if (!plaintext || typeof plaintext !== 'string') {
    throw new Error('Password must be a non-empty string');
  }
  return argonHash(plaintext, ARGON2_OPTIONS);
}

/**
 * Verifies a plaintext password against an Argon2id hash.
 */
export async function verifyPassword(hashString: string, plaintext: string): Promise<boolean> {
  if (!hashString || !plaintext) {
    return false;
  }
  try {
    return await argonVerify(hashString, plaintext);
  } catch {
    return false;
  }
}

/**
 * Validates password complexity:
 * - 8 to 128 characters
 * - At least 1 uppercase letter
 * - At least 1 lowercase letter
 * - At least 1 numeric digit
 */
export function validatePasswordComplexity(password: string): { valid: boolean; reason?: string } {
  if (typeof password !== 'string') {
    return { valid: false, reason: 'Password must be a string' };
  }
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'Password exceeds maximum length of 128 characters' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one uppercase letter' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one lowercase letter' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one numeric digit' };
  }
  return { valid: true };
}
