import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, writeAuditLog } from './db';

const RUNTIME_SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export type AdminRole = 'super_admin' | 'verifier' | 'editor';

export interface AdminSessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminSessionPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function signAdminToken(payload: Omit<AdminSessionPayload, 'exp'>): string {
  const fullPayload: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyAdminToken(token: string): AdminSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAdminBootstrapStatus(): {
  hasEnvPasscode: boolean;
  hasClaimedAdmin: boolean;
  needsInitialClaim: boolean;
} {
  const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
  const adminCount = (db.prepare('SELECT COUNT(*) as c FROM administrators').get() as { c: number }).c;
  return {
    hasEnvPasscode: envPass.length > 0,
    hasClaimedAdmin: adminCount > 0,
    needsInitialClaim: envPass.length === 0 && adminCount === 0,
  };
}

export function claimInitialAdmin(input: {
  email: string;
  name: string;
  password: string;
}): { ok: boolean; error?: string; token?: string; admin?: Omit<AdminSessionPayload, 'exp'> } {
  const status = getAdminBootstrapStatus();
  if (!status.needsInitialClaim) {
    return { ok: false, error: 'Initial administrator has already been configured.' };
  }
  if (!input.email || !input.email.includes('@')) {
    return { ok: false, error: 'Valid administrator email is required.' };
  }
  if (!input.password || input.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }

  const hash = hashPassword(input.password);
  const now = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO administrators (email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(input.email.trim().toLowerCase(), input.name.trim() || 'Chief Editor', 'super_admin', hash, now);

  writeAuditLog({
    actor: input.email.trim().toLowerCase(),
    action: 'CLAIM_INITIAL_ADMIN',
    targetType: 'administrator',
    targetId: String(result.lastInsertRowid),
    newState: 'super_admin',
    notes: 'First-run administrator credential claimed atomically',
  });

  const adminInfo: Omit<AdminSessionPayload, 'exp'> = {
    sub: String(result.lastInsertRowid),
    email: input.email.trim().toLowerCase(),
    name: input.name.trim() || 'Chief Editor',
    role: 'super_admin',
  };

  return { ok: true, token: signAdminToken(adminInfo), admin: adminInfo };
}

export function authenticateAdmin(input: {
  email?: string;
  password: string;
}): { ok: boolean; error?: string; token?: string; admin?: Omit<AdminSessionPayload, 'exp'> } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && input.password) {
    const a = Buffer.from(input.password);
    const b = Buffer.from(envPass);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      const adminInfo: Omit<AdminSessionPayload, 'exp'> = {
        sub: 'env-admin',
        email: input.email?.trim().toLowerCase() || 'admin@sindhjobs.pk',
        name: 'System Administrator',
        role: 'super_admin',
      };
      return { ok: true, token: signAdminToken(adminInfo), admin: adminInfo };
    }
  }

  const email = input.email?.trim().toLowerCase();
  const row = email
    ? (db.prepare('SELECT * FROM administrators WHERE email = ?').get(email) as
        | { id: number; email: string; name: string; role: AdminRole; password_hash: string }
        | undefined)
    : (db.prepare('SELECT * FROM administrators ORDER BY id ASC LIMIT 1').get() as
        | { id: number; email: string; name: string; role: AdminRole; password_hash: string }
        | undefined);

  if (!row || !verifyPassword(input.password, row.password_hash)) {
    return { ok: false, error: 'Invalid administrator credentials.' };
  }

  const adminInfo: Omit<AdminSessionPayload, 'exp'> = {
    sub: String(row.id),
    email: row.email,
    name: row.name,
    role: row.role,
  };
  return { ok: true, token: signAdminToken(adminInfo), admin: adminInfo };
}

export function requireAdmin(allowedRoles: AdminRole[] = ['super_admin', 'verifier', 'editor']) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Administrator authentication required.' });
      return;
    }
    const payload = verifyAdminToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    if (!allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: 'Insufficient role permissions for this operation.' });
      return;
    }
    req.admin = payload;
    next();
  };
}
