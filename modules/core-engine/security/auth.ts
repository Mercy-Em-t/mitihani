import crypto from 'node:crypto';
import type { RoleType } from '../contracts.ts';

export class PasswordHasher {
  public static hash(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }

  public static verify(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
}

export type PlatformAuthRole = RoleType | 'STUDENT';

export interface AuthTokenPayload {
  sub: string;
  role: PlatformAuthRole;
  email: string;
  name: string;
  institutionId: string | null;
  kycStatus?: string;
  admissionNumber?: string;
  iat: number;
  exp: number;
}

export const DEV_AUTH_SECRET = 'mtihani-platform-dev-secret-2026-change-in-prod';
export const DEV_ANALYTICS_SALT = 'mtihani-analytics-hmac-key-2026';

export class RoleTokenService {
  private readonly secret: string;

  constructor(secret?: string) {
    const resolved = secret?.trim() || process.env.AUTH_SECRET?.trim() || '';
    if (process.env.NODE_ENV === 'production') {
      if (!resolved || resolved === DEV_AUTH_SECRET || resolved.length < 16) {
        throw new Error(
          'AUTH_SECRET must be configured to a strong non-default secret (>= 16 chars) in production.'
        );
      }
    }
    this.secret = resolved || DEV_AUTH_SECRET;
  }

  public static constantTimeEquals(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  public sign(
    user: Omit<AuthTokenPayload, 'iat' | 'exp'>,
    ttlSeconds = 24 * 60 * 60
  ): string {
    const now = Math.floor(Date.now() / 1000);
    const payload: AuthTokenPayload = {
      ...user,
      iat: now,
      exp: now + ttlSeconds,
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.secret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  public verify(token: string): AuthTokenPayload | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.secret)
      .update(encoded)
      .digest('base64url');

    if (!RoleTokenService.constantTimeEquals(sig, expectedSig)) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf-8')
      ) as AuthTokenPayload;
      const now = Math.floor(Date.now() / 1000);
      if (!payload.sub || !payload.role || !payload.exp || payload.exp <= now) {
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  }
}

/** Generates a 64-char irreversible HMAC pseudonym so interaction_events carries zero PII. */
export function hashActorPseudonym(subject: string, secret?: string): string {
  const resolved = secret?.trim() || process.env.ANALYTICS_SALT?.trim() || '';
  if (process.env.NODE_ENV === 'production') {
    if (!resolved || resolved === DEV_ANALYTICS_SALT || resolved.length < 12) {
      throw new Error(
        'ANALYTICS_SALT must be configured to a non-default secret in production.'
      );
    }
  }
  const key = resolved || DEV_ANALYTICS_SALT;
  return crypto.createHmac('sha256', key).update(subject).digest('hex');
}
