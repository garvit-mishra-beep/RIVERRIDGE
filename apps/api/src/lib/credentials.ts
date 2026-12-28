import crypto from "node:crypto";
import { hashPassword } from "./password";

/**
 * Controlled demonstration personas per AUTH-001:
 * - Separate, distinct passwords for each worker account.
 * - No universal worker password.
 * - No hardcoded administrative passwords committed to public source or reports.
 * - Synthetic customer credentials restricted to explicitly designated demo accounts.
 */
export interface DemoCredentialProfile {
  identifier: string; // employee code or email
  email: string;
  role: string;
  envVarName: string;
}

export const DESIGNATED_DEMO_PERSONAS: Record<string, DemoCredentialProfile> = {
  OWNER: {
    identifier: "EMP-001",
    email: "meera.patel@riverridge.internal",
    role: "OWNER",
    envVarName: "DEMO_OWNER_PASSWORD",
  },
  MANAGER: {
    identifier: "EMP-002",
    email: "rajesh.varma@riverridge.internal",
    role: "PRODUCTION_MANAGER",
    envVarName: "DEMO_MANAGER_PASSWORD",
  },
  INVENTORY: {
    identifier: "EMP-003",
    email: "anita.desai@riverridge.internal",
    role: "INVENTORY_MANAGER",
    envVarName: "DEMO_INVENTORY_PASSWORD",
  },
  QA: {
    identifier: "EMP-004",
    email: "vikram.singh@riverridge.internal",
    role: "QC_INSPECTOR",
    envVarName: "DEMO_QC_PASSWORD",
  },
  CUSTOMER: {
    identifier: "arjun.sharma@example.com",
    email: "arjun.sharma@example.com",
    role: "CUSTOMER",
    envVarName: "DEMO_CUSTOMER_PASSWORD",
  },
};

/**
 * Resolves the plaintext password for a designated persona from the environment.
 * Fails securely in production when explicit environment credentials are not configured.
 */
export function getPersonaPlaintextPassword(
  personaKey: keyof typeof DESIGNATED_DEMO_PERSONAS,
): string {
  const profile = DESIGNATED_DEMO_PERSONAS[personaKey];
  if (!profile) {
    throw new Error(`Unknown persona key: ${String(personaKey)}`);
  }

  const configured = process.env[profile.envVarName]?.trim();
  if (configured) {
    return configured;
  }

  const nodeEnv = process.env.NODE_ENV || "development";
  if (nodeEnv === "production") {
    throw new Error(
      `Security Error: Environment variable ${profile.envVarName} is required for demo credential provisioning in production.`,
    );
  }

  const dbUrl = process.env.DATABASE_URL || "";
  if (dbUrl && !dbUrl.includes("127.0.0.1") && !dbUrl.includes("localhost")) {
    throw new Error(
      `Security Error: Explicit ${profile.envVarName} is required when targeting a non-local database.`,
    );
  }

  // Isolated non-production synthetic fixture fallback (never valid in production)
  return `TestOnly_${String(personaKey)}_Fixture#2026`;
}

/**
 * Computes an unguessable locked hash for non-demonstration synthetic accounts.
 * Ensures the 46 non-demo workers and 499 non-demo customers cannot be accessed with any shared password.
 */
export async function generateLockedAccountHash(
  accountIdentifier: string,
): Promise<string> {
  const randomSecret = crypto.randomBytes(32).toString("hex");
  return hashPassword(`!LOCKED_${accountIdentifier}_${randomSecret}!`);
}

/**
 * Computes the Argon2id hash for a designated persona.
 */
export async function getPersonaPasswordHash(
  personaKey: keyof typeof DESIGNATED_DEMO_PERSONAS,
): Promise<string> {
  const plaintext = getPersonaPlaintextPassword(personaKey);
  return hashPassword(plaintext);
}
