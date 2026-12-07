import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { db, logAuditEvent } from './db.ts';

export const SESSION_COOKIE_NAME = 'kg_admin_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
// Per (ip, username) ceiling. Deliberately high: it throttles one attacker
// identity without ever hard-locking a real account for everybody else.
const MAX_FAILURES_PER_IDENTITY = 50;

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

// ---------------------------------------------------------------------------
// Secrets (fail closed in production)
// ---------------------------------------------------------------------------
let cachedSecret: string | null = null;

function readDevSecret(): string {
  const dir = path.resolve(process.cwd(), 'data');
  const file = path.join(dir, '.dev-session-secret');
  try {
    if (fs.existsSync(file)) {
      const existing = fs.readFileSync(file, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    fs.mkdirSync(dir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(file, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

/**
 * A missing or short SESSION_SECRET is fatal in production: without it the
 * session tokens, TOTP secrets and audit chain cannot be protected, and a
 * per-process random fallback would silently invalidate sessions on restart.
 */
export function getSessionSecret(): string {
  if (cachedSecret) return cachedSecret;
  const provided = (process.env.SESSION_SECRET || '').trim();
  if (provided.length >= 32) {
    cachedSecret = provided;
    return cachedSecret;
  }
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_DEV_SECRET !== 'true') {
    throw new Error(
      'SESSION_SECRET must be set to at least 32 characters in production. Refusing to start with a weak session secret.'
    );
  }
  cachedSecret = readDevSecret();
  return cachedSecret;
}

export function assertRuntimeSecrets() {
  getSessionSecret();
}

function encryptionKey(): Buffer {
  return crypto.createHash('sha256').update(getSessionSecret()).digest();
}

/** AES-256-GCM at rest for TOTP secrets. Plaintext values are still readable for migration. */
export function encryptSecret(plain: string): string {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return `enc:v1:${iv.toString('base64url')}:${cipher.getAuthTag().toString('base64url')}:${ciphertext.toString('base64url')}`;
}

export function decryptSecret(stored: string): string {
  if (!stored) return '';
  if (!stored.startsWith('enc:v1:')) return stored; // pre-migration plaintext
  try {
    const parts = stored.split(':');
    if (parts.length !== 5) return '';
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const ciphertext = Buffer.from(parts[4], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Identity helpers
// ---------------------------------------------------------------------------
/**
 * Express resolves req.ip from the socket, honouring `trust proxy` when the
 * deployment declares its proxy hops. `X-Forwarded-For` is never read directly,
 * because the left-most entry is attacker-controlled on a direct connection.
 */
export function getClientIp(req: Request): string {
  const raw = req.ip || req.socket.remoteAddress || 'unknown';
  return String(raw).replace(/^::ffff:/, '');
}

function hashUserAgent(ua: string | undefined): string {
  return crypto.createHash('sha256').update(ua || 'unknown').digest('hex').slice(0, 24);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Persistent SQLite-backed rate limiting
// ---------------------------------------------------------------------------
interface RateRow {
  key: string;
  count: number;
  first_attempt: number;
  locked_until: number;
}

function readRateRow(key: string): RateRow | undefined {
  return db
    .prepare('SELECT key, count, first_attempt, locked_until FROM auth_rate_limits WHERE key = ?')
    .get(key) as RateRow | undefined;
}

/** Check without consuming an attempt. */
export function peekPersistentRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const row = readRateRow(key);
  if (!row) return { allowed: true, retryAfterSec: 0 };
  if (row.locked_until > now) {
    return { allowed: false, retryAfterSec: Math.ceil((row.locked_until - now) / 1000) };
  }
  if (now - row.first_attempt > windowMs) return { allowed: true, retryAfterSec: 0 };
  if (row.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.ceil((row.first_attempt + windowMs - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/** Record one attempt and lock the key once the ceiling is reached. */
export function bumpPersistentRateLimit(key: string, maxAttempts: number, windowMs: number): number {
  const now = Date.now();
  const row = readRateRow(key);
  if (!row || now - row.first_attempt > windowMs) {
    db.prepare(`
      INSERT INTO auth_rate_limits (key, count, first_attempt, locked_until)
      VALUES (?, 1, ?, 0)
      ON CONFLICT(key) DO UPDATE SET count = 1, first_attempt = excluded.first_attempt, locked_until = 0
    `).run(key, now);
    return 1;
  }
  const next = row.count + 1;
  const lockedUntil = next >= maxAttempts ? now + windowMs : 0;
  db.prepare('UPDATE auth_rate_limits SET count = ?, locked_until = ? WHERE key = ?').run(
    next,
    lockedUntil,
    key
  );
  return next;
}

/** Check-and-consume helper used by public write endpoints. */
export function checkPersistentRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const peek = peekPersistentRateLimit(key, maxAttempts, windowMs);
  if (!peek.allowed) return peek;
  bumpPersistentRateLimit(key, maxAttempts, windowMs);
  return { allowed: true, retryAfterSec: 0 };
}

export function clearRateLimit(key: string) {
  db.prepare('DELETE FROM auth_rate_limits WHERE key = ?').run(key);
}

// ---------------------------------------------------------------------------
// Origin / gateway isolation
// ---------------------------------------------------------------------------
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

export function getAllowedAdminOrigins(): string[] {
  const envOrigins = process.env.ADMIN_ORIGINS || process.env.ADMIN_ORIGIN || '';
  const list = parseOrigins(envOrigins);
  if (list.length > 0) return list;

  const platformOrigin = normalizeOrigin(process.env.RENDER_EXTERNAL_URL || '');
  if (platformOrigin) return [platformOrigin];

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

  const platformOrigin = normalizeOrigin(process.env.RENDER_EXTERNAL_URL || '');
  if (platformOrigin) return [platformOrigin];

  return [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];
}

export interface OriginCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Decides whether a browser request may call the admin API.
 *
 * - `Sec-Fetch-Site: cross-site` is always rejected.
 * - A present Origin must be in the admin allowlist.
 * - A browser request with no Origin must still carry `Sec-Fetch-Site`
 *   (same-origin / same-site / none); a request with neither header is not a
 *   browser navigation/fetch and is refused unless explicitly allowed.
 */
export function evaluateAdminOrigin(req: Request): OriginCheckResult {
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  const origin = req.headers.origin;

  if (fetchSite === 'cross-site') return { allowed: false, reason: 'cross-site fetch' };

  if (origin) {
    const allowed = getAllowedAdminOrigins();
    if (!allowed.includes(origin)) return { allowed: false, reason: `untrusted origin ${origin}` };
    return { allowed: true };
  }

  if (fetchSite) return { allowed: true };

  // No browser metadata at all (curl, scripts). Only opt-in tooling may pass.
  if (process.env.ALLOW_NON_BROWSER_ADMIN === 'true') return { allowed: true };
  return { allowed: false, reason: 'missing Origin and Sec-Fetch-Site' };
}

export function enforceAdminOrigin(req: Request, res: Response, next: NextFunction) {
  const result = evaluateAdminOrigin(req);
  if (!result.allowed) {
    logAuditEvent({
      actor: 'anonymous',
      action: 'ADMIN_ORIGIN_BLOCKED',
      ipAddress: getClientIp(req),
      details: { origin: req.headers.origin || null, path: req.path, reason: result.reason },
    });
    return res.status(403).json({
      error: 'Forbidden: Admin API access is restricted to the isolated Admin origin.',
    });
  }
  next();
}

/**
 * Optional defence in depth: when ADMIN_GATEWAY_SECRET is configured, admin
 * endpoints only answer requests that arrive through the admin service proxy,
 * which injects the shared header. Direct hits on the public API fail closed.
 */
export function enforceAdminGateway(req: Request, res: Response, next: NextFunction) {
  const expected = (process.env.ADMIN_GATEWAY_SECRET || '').trim();
  if (!expected) return next();
  const provided = String(req.headers['x-kg-admin-gateway'] || '');
  if (!safeEqual(provided, expected)) {
    logAuditEvent({
      actor: 'anonymous',
      action: 'ADMIN_GATEWAY_BLOCKED',
      ipAddress: getClientIp(req),
      details: { path: req.path },
    });
    return res.status(403).json({ error: 'Forbidden: Admin API is not reachable on this path.' });
  }
  next();
}

/**
 * Public write endpoints must be same-origin JSON. This blocks classic
 * cross-site form posts (which are always urlencoded/multipart) and any
 * browser request flagged cross-site.
 */
export function enforcePublicOrigin(req: Request, res: Response, next: NextFunction) {
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site') {
    return res.status(403).json({ error: 'Forbidden: cross-site request blocked.' });
  }

  const origin = req.headers.origin;
  if (origin) {
    const allowed = [...getAllowedStorefrontOrigins(), ...getAllowedAdminOrigins()];
    if (!allowed.includes(origin)) {
      return res.status(403).json({ error: 'Forbidden: untrusted origin.' });
    }
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.startsWith('application/json')) {
    return res.status(415).json({ error: 'Content-Type must be application/json.' });
  }

  next();
}

// ---------------------------------------------------------------------------
// Session cookies
// ---------------------------------------------------------------------------
export function setSessionCookie(res: Response, token: string, req: Request) {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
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
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  const origin = req.headers.origin || '';
  const isCrossOriginHttps = isHttps && !origin.includes('localhost') && !origin.includes('127.0.0.1');

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isCrossOriginHttps ? 'none' : 'lax',
    path: '/api/admin',
  });
}

// ---------------------------------------------------------------------------
// Authentication middleware
// ---------------------------------------------------------------------------
export function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const cookieToken = String(req.cookies?.[SESSION_COOKIE_NAME] || '');
  let token = cookieToken;

  if (!token && process.env.ALLOW_BEARER_AUTH === 'true') {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) token = authHeader.substring(7).trim();
  }

  if (!token || token.length < 32) {
    return res.status(401).json({ error: 'Unauthorized: Valid authenticated session required.' });
  }

  const tokenHash = hashSessionToken(token);
  const session = db
    .prepare(
      `SELECT s.token, s.username, s.role, s.csrf_token, s.expires_at, s.user_agent_hash,
              u.display_name, u.totp_enabled, u.is_active
       FROM admin_sessions s
       JOIN admin_users u ON u.username = s.username
       WHERE s.token = ?`
    )
    .get(tokenHash) as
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
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(tokenHash);
    return res.status(401).json({ error: 'Unauthorized: Session expired. Please sign in again.' });
  }

  const incomingUaHash = hashUserAgent(req.headers['user-agent']);
  if (session.user_agent_hash && session.user_agent_hash !== incomingUaHash) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(tokenHash);
    logAuditEvent({
      actor: session.username,
      role: session.role,
      action: 'SESSION_UA_MISMATCH_REVOKED',
      ipAddress: getClientIp(req),
    });
    return res.status(401).json({ error: 'Unauthorized: Session invalidated due to client fingerprint mismatch.' });
  }

  // CSRF double-submit is required for every state-changing call, whichever
  // credential carried the request.
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  if (isMutating) {
    const csrfHeader = String(req.headers['x-csrf-token'] || '');
    if (!safeEqual(csrfHeader, session.csrf_token)) {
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

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------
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
  `).run(
    hashSessionToken(token),
    username,
    role,
    csrfToken,
    getClientIp(req),
    hashUserAgent(req.headers['user-agent']),
    now,
    expiresAt
  );

  return { token, csrfToken, expiresAt };
}

/** Revoke every session for a user, optionally keeping the current one. */
export function revokeUserSessions(username: string, exceptRawToken?: string) {
  if (exceptRawToken) {
    db.prepare('DELETE FROM admin_sessions WHERE username = ? AND token <> ?').run(
      username,
      hashSessionToken(exceptRawToken)
    );
  } else {
    db.prepare('DELETE FROM admin_sessions WHERE username = ?').run(username);
  }
}

// ---------------------------------------------------------------------------
// Short-lived 2FA challenge token
// ---------------------------------------------------------------------------
export function createShortLivedChallengeToken(username: string): string {
  const payload = {
    u: username,
    exp: Date.now() + 5 * 60 * 1000,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyShortLivedChallengeToken(token: string): string | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
    if (!safeEqual(sig, expectedSig)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.u || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// TOTP
// ---------------------------------------------------------------------------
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
    const raw = `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    plain.push(raw);
    hashed.push(bcrypt.hashSync(raw, 10));
  }
  return { plain, hashed };
}

// ---------------------------------------------------------------------------
// Login failure handling: progressive delay, never a global hard lockout
// ---------------------------------------------------------------------------
export function recordFailedLoginAttempt(username: string): number {
  const user = db
    .prepare('SELECT failed_attempts FROM admin_users WHERE username = ?')
    .get(username) as { failed_attempts: number } | undefined;
  if (!user) return 0;
  const next = (user.failed_attempts || 0) + 1;
  // locked_until is intentionally left untouched: an unauthenticated attacker
  // must never be able to lock the real owner out of the ERP.
  db.prepare('UPDATE admin_users SET failed_attempts = ? WHERE username = ?').run(next, username);
  return next;
}

/** Delay applied before answering a failed password/TOTP attempt. */
export function loginBackoffMs(attempts: number): number {
  if (attempts <= 1) return 0;
  return Math.min(2000, 150 * 2 ** Math.min(attempts - 1, 4));
}

export function resetLoginFailures(username: string) {
  db.prepare('UPDATE admin_users SET failed_attempts = 0, locked_until = 0, last_login_at = ? WHERE username = ?').run(
    new Date().toISOString(),
    username
  );
}

export { MAX_FAILED_LOGIN_ATTEMPTS, MAX_FAILURES_PER_IDENTITY, LOCKOUT_DURATION_MS };
