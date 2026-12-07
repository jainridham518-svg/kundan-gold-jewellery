import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const HF_CACHE_DIR = path.join(DATA_DIR, 'hf-cache');
export const CREDENTIALS_FILE = path.join(DATA_DIR, '.initial-credentials.json');

for (const dir of [DATA_DIR, UPLOADS_DIR, HF_CACHE_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const DB_PATH = path.join(DATA_DIR, 'kundan.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function generateStrongPassword(length = 16): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_';
  const all = upper + lower + digits + symbols;
  const bytes = crypto.randomBytes(length);
  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomBytes(1)[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      metal TEXT NOT NULL CHECK(metal IN ('Gold', 'Silver')),
      category TEXT NOT NULL,
      purity TEXT NOT NULL,
      weight TEXT NOT NULL,
      weight_in_grams REAL NOT NULL,
      size TEXT,
      description TEXT NOT NULL,
      images TEXT NOT NULL,
      image_alts TEXT NOT NULL DEFAULT '[]',
      collections TEXT NOT NULL,
      is_placeholder INTEGER NOT NULL DEFAULT 0,
      is_in_stock INTEGER NOT NULL DEFAULT 1,
      making_charge_percent REAL NOT NULL DEFAULT 12.0,
      stock_qty INTEGER NOT NULL DEFAULT 1,
      sku TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      interest TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'completed', 'cancelled')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_address TEXT,
      items_json TEXT NOT NULL,
      total_weight_grams REAL NOT NULL,
      total_estimated_amount REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('showroom', 'upi_advance', 'whatsapp')),
      payment_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK(payment_status IN ('pending_verification', 'advance_paid', 'paid_at_showroom', 'cancelled')),
      order_status TEXT NOT NULL DEFAULT 'new' CHECK(order_status IN ('new', 'confirmed', 'in_crafting', 'ready_for_pickup', 'completed', 'cancelled')),
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_inquiries (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      metal_type TEXT NOT NULL,
      purity TEXT NOT NULL,
      approx_weight_grams REAL,
      budget_inr REAL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'contacted', 'quoted', 'accepted', 'rejected')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rate_settings (
      id TEXT PRIMARY KEY,
      gold_24k_buy REAL,
      gold_24k_sell REAL,
      silver_fine999_buy REAL,
      silver_fine999_sell REAL,
      use_live_api INTEGER NOT NULL DEFAULT 1,
      markup_percent REAL NOT NULL DEFAULT 0.0,
      last_updated TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      username TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner' CHECK(role IN ('owner', 'staff')),
      display_name TEXT,
      totp_secret TEXT,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      recovery_codes_hash TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      csrf_token TEXT NOT NULL DEFAULT '',
      ip_address TEXT,
      user_agent_hash TEXT,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (username) REFERENCES admin_users(username) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auth_rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      first_attempt INTEGER NOT NULL,
      locked_until INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      role TEXT,
      action TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      ip_address TEXT,
      details_json TEXT,
      prev_hash TEXT,
      row_hash TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kb_documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      filename TEXT,
      source_text TEXT NOT NULL,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      embedding_model TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kb_chunks (
      id TEXT PRIMARY KEY,
      doc_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      heading TEXT,
      content TEXT NOT NULL,
      embedding_json TEXT,
      tokens_json TEXT,
      FOREIGN KEY (doc_id) REFERENCES kb_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      top_intent TEXT,
      matched_doc_ids TEXT NOT NULL DEFAULT '[]',
      matched_product_ids TEXT NOT NULL DEFAULT '[]',
      confidence REAL NOT NULL DEFAULT 0,
      was_fallback INTEGER NOT NULL DEFAULT 0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing kundan.db files
  ensureColumn('products', 'image_alts', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('products', 'making_charge_percent', 'REAL NOT NULL DEFAULT 12.0');
  ensureColumn('products', 'stock_qty', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('products', 'sku', 'TEXT');
  ensureColumn('products', 'updated_at', 'TEXT');

  // Migrate seeded product media to the optimized WebP assets (idempotent, products assets only)
  db.prepare(`
    UPDATE products SET images = REPLACE(images, 'temple_jewellery_suite.webp', 'gold_temple_necklace.webp')
    WHERE images LIKE '%temple_jewellery_suite%'
  `).run();
  db.prepare(`
    UPDATE products SET images = REPLACE(images, '.jpg', '.webp')
    WHERE images LIKE '%/assets/products/%.jpg%' AND images NOT LIKE '%/uploads/%'
  `).run();

  ensureColumn('admin_users', 'role', "TEXT NOT NULL DEFAULT 'owner'");
  ensureColumn('admin_users', 'display_name', 'TEXT');
  ensureColumn('admin_users', 'totp_secret', 'TEXT');
  ensureColumn('admin_users', 'totp_enabled', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('admin_users', 'recovery_codes_hash', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('admin_users', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('admin_users', 'failed_attempts', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('admin_users', 'locked_until', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('admin_users', 'last_login_at', 'TEXT');

  ensureColumn('admin_sessions', 'role', "TEXT NOT NULL DEFAULT 'owner'");
  ensureColumn('admin_sessions', 'csrf_token', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('admin_sessions', 'ip_address', 'TEXT');
  ensureColumn('admin_sessions', 'user_agent_hash', 'TEXT');

  // Tamper-evident audit chain (hash of previous row + this row's content).
  ensureColumn('audit_logs', 'prev_hash', 'TEXT');
  ensureColumn('audit_logs', 'row_hash', 'TEXT');

  // Remove legacy insecure hardcoded 'admin' / 'kundan@2026' user if present
  const legacyAdmin = db
    .prepare('SELECT username, password_hash FROM admin_users WHERE username = ?')
    .get('admin') as { username: string; password_hash: string } | undefined;

  if (legacyAdmin && bcrypt.compareSync('kundan@2026', legacyAdmin.password_hash)) {
    db.prepare('DELETE FROM admin_users WHERE username = ?').run('admin');
  }

  // Bootstrap hardened owner & staff credentials if missing
  const ownerRow = db.prepare("SELECT username FROM admin_users WHERE role = 'owner'").get();
  const staffRow = db.prepare("SELECT username FROM admin_users WHERE role = 'staff'").get();

  const generatedCredentials: Record<string, { username: string; password: string; role: string }> = {};

  if (!ownerRow) {
    // Randomised default username: the well-known 'kundan_owner' label is no
    // longer a standing half of the credentials. Set ADMIN_OWNER_USERNAME to pin it.
    const ownerUsername =
      process.env.ADMIN_OWNER_USERNAME || `kundan_owner_${crypto.randomBytes(3).toString('hex')}`;
    const ownerPassword = process.env.ADMIN_OWNER_PASSWORD || generateStrongPassword(18);
    const hash = bcrypt.hashSync(ownerPassword, 12);
    db.prepare(`
      INSERT INTO admin_users (username, password_hash, role, display_name, is_active, created_at)
      VALUES (?, ?, 'owner', 'Showroom Owner', 1, ?)
    `).run(ownerUsername, hash, new Date().toISOString());
    generatedCredentials.owner = { username: ownerUsername, password: ownerPassword, role: 'owner' };
  }

  if (!staffRow) {
    const staffUsername =
      process.env.ADMIN_STAFF_USERNAME || `kundan_desk_${crypto.randomBytes(3).toString('hex')}`;
    const staffPassword = process.env.ADMIN_STAFF_PASSWORD || generateStrongPassword(16);
    const hash = bcrypt.hashSync(staffPassword, 12);
    db.prepare(`
      INSERT INTO admin_users (username, password_hash, role, display_name, is_active, created_at)
      VALUES (?, ?, 'staff', 'Showroom Desk Staff', 1, ?)
    `).run(staffUsername, hash, new Date().toISOString());
    generatedCredentials.staff = { username: staffUsername, password: staffPassword, role: 'staff' };
  }

  if (Object.keys(generatedCredentials).length > 0) {
    fs.writeFileSync(
      CREDENTIALS_FILE,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          note: 'Keep these initial credentials private. Enable TOTP 2FA immediately after first login.',
          accounts: generatedCredentials,
        },
        null,
        2
      ),
      { mode: 0o600 }
    );
    console.log('[Security] Initialized hardened Owner/Staff accounts. Credentials written to data/.initial-credentials.json');
  }

  const rateRow = db.prepare('SELECT id FROM rate_settings WHERE id = ?').get('global');
  if (!rateRow) {
    db.prepare(`
      INSERT INTO rate_settings (id, gold_24k_buy, gold_24k_sell, silver_fine999_buy, silver_fine999_sell, use_live_api, markup_percent, last_updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('global', 8650, 8450, 98.5, 96.5, 1, 0.0, new Date().toISOString());
  }
}

function auditHmacKey(): string {
  const provided = (process.env.SESSION_SECRET || '').trim();
  return provided.length >= 32 ? provided : 'kundan-gold-dev-audit-key';
}

/**
 * Append an audit row and link it to the previous row with an HMAC. Rewriting
 * or deleting a historical row breaks the chain, so the log is tamper-evident
 * rather than merely append-only by convention.
 */
export function logAuditEvent(params: {
  actor: string;
  role?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown> | null;
}) {
  try {
    const createdAt = new Date().toISOString();
    const previous = db
      .prepare('SELECT row_hash FROM audit_logs ORDER BY id DESC LIMIT 1')
      .get() as { row_hash: string | null } | undefined;
    const prevHash = previous?.row_hash || 'GENESIS';
    const payload = JSON.stringify([
      prevHash,
      params.actor,
      params.role || null,
      params.action,
      params.targetType || null,
      params.targetId || null,
      params.ipAddress || null,
      params.details || null,
      createdAt,
    ]);
    const rowHash = crypto.createHmac('sha256', auditHmacKey()).update(payload).digest('hex');

    db.prepare(`
      INSERT INTO audit_logs (actor, role, action, target_type, target_id, ip_address, details_json, prev_hash, row_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      params.actor,
      params.role || null,
      params.action,
      params.targetType || null,
      params.targetId || null,
      params.ipAddress || null,
      params.details ? JSON.stringify(params.details) : null,
      prevHash,
      rowHash,
      createdAt
    );
  } catch (err) {
    console.error('[Audit] Failed to write audit log:', err);
  }
}

/**
 * Warns when a hosted deployment has no persistent data mount. With
 * REQUIRE_PERSISTENT_DATA=true the process refuses to start instead.
 */
export function checkPersistenceConfig() {
  const onHost = Boolean(process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.FLY_APP_NAME);
  const persistent = process.env.DATA_DIR_PERSISTENT === 'true';
  if (onHost && !persistent) {
    const message =
      '[Storage] data/ is on the ephemeral container filesystem: SQLite, uploads and audit history reset on every deploy or restart. Mount a persistent disk and set DATA_DIR_PERSISTENT=true.';
    if (process.env.REQUIRE_PERSISTENT_DATA === 'true') throw new Error(message);
    console.warn(message);
  }
}
