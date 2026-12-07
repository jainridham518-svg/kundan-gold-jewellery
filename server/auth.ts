import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { db, logAuditEvent } from './db.ts';

export const SESSION_COOKIE_NAME = 'kg_admin_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export interface AdminUserSession {
  username: string;
  role: 'owner' | 'staff';
  displayName: string;
  totpEnabled: boolean;
  csrfToken: string;
}

export interface AuthenticatedRequest extends Request {
  adminUser?: AdminUserSession;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function hashUserAgent(ua: string | undefined): string {
  return crypto.createHash('sha256').update(ua || 'unknown').digest('hex').slice(0, 24);
}

/**
 * Persistent SQLite-backed rate limiter (survives restarts)
 */
export function checkPersistentRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const row = db
    .prepare('SELECT key, count, first_attempt, locked_until FROM auth_rate_limits WHERE key = ?')
    .get(key) as { key: string; count: number; first_attempt: number; locked_until: number } | undefined;

  if (row && row.locked_until > now) {
    return { allowed: false, retryAfterSec: Math.ceil((row.locked_until - now) / 1000) };
  }

  if (!row || now - row.first_attempt > windowMs) {
    db.prepare(`
      INSERT INTO auth_rate_limits (key, count, first_attempt, locked_until)
      VALUES (?, 1, ?, 0)
      ON CONFLICT(key) DO UPDATE SET count = 1, first_attempt = excluded.first_attempt, locked_until = 0
    `).run(key, now);
    return { allowed: true, retryAfterSec: 0 };
  }

  const nextCount = row.count + 1;
  if (nextCount > maxAttempts) {
    const lockedUntil = now + windowMs;
    db.prepare('UPDATE auth_rate_limits SET count = ?, locked_until = ? WHERE key = ?').run(
      nextCount,
      lockedUntil,
      key
    );
    return { allowed: false, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  db.prepare('UPDATE auth_rate_limits SET count = ? WHERE key = ?').run(nextCount, key);
  return { allowed: true, retryAfterSec: 0 };
}

export function clearRateLimit(key: string) {
  db.prepare('DELETE FROM auth_rate_limits WHERE key = ?').run(key);
}

/**
 * Hosts such as Render can inject a bare hostname (e.g. "kundan-gold.onrender.com")
 * when one service references another. Normalise every entry into a full origin so
 * allowlist comparisons against the browser's Origin header match exactly.
 */
function normalizeOrigin(entry: string): string {
  const value = entry.trim();
  if (!value) return '';
  const withoutSlash = value.replace(/\/$/, '');
  if (/^https?:\/\//i.test(withoutSlash)) return withoutSlash;
  const isLoopback = withoutSlash.startsWith('localhost') || withoutSlash.startsWith('127.0.0.1');
  return `${isLoopback ? 'http' : 'https'}://${withoutSlash}`;
}

function parseOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
}

/**
 * Origin allowlist for Admin Portal isolation.
 * In production, ADMIN_ORIGINS must explicitly match the isolated Admin Portal origin(s).
 */
export function getAllowedAdminOrigins(): string[] {
  const envOrigins = process.env.ADMIN_ORIGINS || process.env.ADMIN_ORIGIN || '';
  const list = parseOrigins(envOrigins);

  if (list.length > 0) return list;

  // Hosted platforms expose the service's own public origin. On the isolated Admin
  // service that origin IS the admin origin, so trust it when ADMIN_ORIGINS is unset.
  const platformOrigin = normalizeOrigin(process.env.RENDER_EXTERNAL_URL || '');
  if (platformOrigin) return [platformOrigin];

  // Local development defaults: separate Admin port (3001 / 5174)
  return [
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
  ];
}

export function getAllowedStorefrontOrigins(): string[] {
  const envOrigins = process.env.STOREFRONT_ORIGINS || process.env.STOREFRONT_ORIGIN || '';
  const list = parseOrigins(envOrigins);

  if (list.length > 0) return list;

  // Hosted platforms expose the service's own public origin; trust it for the storefront.
  const platformOrigin = normalizeOrigin(process.env.RENDER_EXTERNAL_URL || '');
  if (platformOrigin) return [platformOrigin];

  return [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];
}

/**
 * Middleware: Blocks requests to /api/admin/* if an Origin header is present
 * from an untrusted origin (e.g. from the public Customer Storefront origin).
 */
export function enforceAdminOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin) {
    const allowed = getAllowedAdminOrigins();
    if (!allowed.includes(origin)) {
      logAuditEvent({
        actor: 'anonymous',
        action: 'ADMIN_ORIGIN_BLOCKED',
        ipAddress: getClientIp(req),
        details: { origin, path: req.path },
      });
      return res.status(403).json({
        error: 'Forbidden: Admin API access is restricted to the isolated Admin origin.',
      });
    }
  }
  next();
}

export function setSessionCookie(res: Response, token: string, req: Request) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  const origin = req.headers.origin || '';
  const isCrossOriginHttps = isHttps && !origin.includes('localhost') && !origin.includes('127.0.0.1');

  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isCrossOriginHttps ? 'none' : 'lax',
    path: '/api/admin',
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res: Response, req: Request) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  const origin = req.headers.origin || '';
  const isCrossOriginHttps = isHttps && !origin.includes('localhost') && !origin.includes('127.0.0.1');

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isCrossOriginHttps ? 'none' : 'lax',
    path: '/api/admin',
  });
}

export function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.substring(7).trim() : '';
  const token = (cookieToken || bearerToken || '').trim();

  if (!token || token.length < 32) {
    return res.status(401).json({
      error: 'Unauthorized: Valid authenticated session required.',
    });
  }

  const session = db
    .prepare(
      `SELECT s.token, s.username, s.role, s.csrf_token, s.expires_at, s.user_agent_hash,
              u.display_name, u.totp_enabled, u.is_active
       FROM admin_sessions s
       JOIN admin_users u ON u.username = s.username
       WHERE s.token = ?`
    )
    .get(token) as
    | {
        token: string;
        username: string;
        role: 'owner' | 'staff';
        csrf_token: string;
        expires_at: number;
        user_agent_hash: string | null;
        display_name: string | null;
        totp_enabled: number;
        is_active: number;
      }
    | undefined;

  if (!session || session.is_active !== 1) {
    return res.status(401).json({ error: 'Unauthorized: Session invalid or account disabled.' });
  }

  if (Date.now() > session.expires_at) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    return res.status(401).json({ error: 'Unauthorized: Session expired. Please sign in again.' });
  }

  // Bind session to User-Agent fingerprint when cookie auth is used
  const incomingUaHash = hashUserAgent(req.headers['user-agent']);
  if (session.user_agent_hash && session.user_agent_hash !== incomingUaHash) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    logAuditEvent({
      actor: session.username,
      role: session.role,
      action: 'SESSION_UA_MISMATCH_REVOKED',
      ipAddress: getClientIp(req),
    });
    return res.status(401).json({ error: 'Unauthorized: Session invalidated due to client fingerprint mismatch.' });
  }

  // Enforce CSRF double-submit header on all state-changing requests when using cookie auth
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  if (isMutating && cookieToken) {
    const csrfHeader = (req.headers['x-csrf-token'] as string | undefined) || '';
    if (!csrfHeader || !crypto.timingSafeEqual(Buffer.from(csrfHeader), Buffer.from(session.csrf_token))) {
      return res.status(403).json({ error: 'Forbidden: Missing or invalid CSRF token.' });
    }
  }

  req.adminUser = {
    username: session.username,
    role: session.role,
    displayName: session.display_name || session.username,
    totpEnabled: Boolean(session.totp_enabled),
    csrfToken: session.csrf_token,
  };

  next();
}

export function requireOwnerRole(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.adminUser || req.adminUser.role !== 'owner') {
    logAuditEvent({
      actor: req.adminUser?.username || 'unknown',
      role: req.adminUser?.role || null,
      action: 'OWNER_PRIVILEGE_DENIED',
      ipAddress: getClientIp(req),
      details: { path: req.path, method: req.method },
    });
    return res.status(403).json({ error: 'Forbidden: This action requires Owner privileges.' });
  }
  next();
}

export function createAdminSession(
  username: string,
  role: 'owner' | 'staff',
  req: Request
): { token: string; csrfToken: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  db.prepare(`
    INSERT INTO admin_sessions (token, username, role, csrf_token, ip_address, user_agent_hash, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(token, username, role, csrfToken, getClientIp(req), hashUserAgent(req.headers['user-agent']), now, expiresAt);

  return { token, csrfToken, expiresAt };
}

export function createShortLivedChallengeToken(username: string): string {
  const payload = {
    u: username,
    exp: Date.now() + 5 * 60 * 1000, // 5 min TOTP challenge window
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const secret = process.env.SESSION_SECRET || getOrCreateRuntimeSecret();
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyShortLivedChallengeToken(token: string): string | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const secret = process.env.SESSION_SECRET || getOrCreateRuntimeSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.u || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

let runtimeSecret: string | null = null;
function getOrCreateRuntimeSecret(): string {
  if (!runtimeSecret) {
    runtimeSecret = crypto.randomBytes(32).toString('hex');
  }
  return runtimeSecret;
}

export async function generateTotpSetup(username: string): Promise<{
  secret: string;
  otpauthUri: string;
  qrSvg: string;
}> {
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: 'Kundan Gold ERP',
    label: username,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  });
  const otpauthUri = totp.toString();
  const qrSvg = await QRCode.toString(otpauthUri, {
    type: 'svg',
    margin: 2,
    width: 200,
    color: { dark: '#1C1917', light: '#FAF8F4' },
  });
  return { secret: secret.base32, otpauthUri, qrSvg };
}

export function verifyTotpCode(secretBase32: string, code: string): boolean {
  try {
    const clean = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(clean)) return false;
    const totp = new OTPAuth.TOTP({
      issuer: 'Kundan Gold ERP',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });
    const delta = totp.validate({ token: clean, window: 1 });
    return delta !== null;
  } catch {
    return false;
  }
}

export function generateRecoveryCodes(): { plain: string[]; hashed: string[] } {
  const plain: string[] = [];
  const hashed: string[] = [];
  for (let i = 0; i < 6; i++) {
    const raw = `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    plain.push(raw);
    hashed.push(bcrypt.hashSync(raw, 10));
  }
  return { plain, hashed };
}

export function recordFailedLoginAttempt(username: string) {
  const user = db
    .prepare('SELECT failed_attempts FROM admin_users WHERE username = ?')
    .get(username) as { failed_attempts: number } | undefined;
  if (!user) return;
  const next = (user.failed_attempts || 0) + 1;
  const lockedUntil = next >= MAX_FAILED_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_DURATION_MS : 0;
  db.prepare('UPDATE admin_users SET failed_attempts = ?, locked_until = ? WHERE username = ?').run(
    next,
    lockedUntil,
    username
  );
}

export function resetLoginFailures(username: string) {
  db.prepare('UPDATE admin_users SET failed_attempts = 0, locked_until = 0, last_login_at = ? WHERE username = ?').run(
    new Date().toISOString(),
    username
  );
}
