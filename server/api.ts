import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import sharp from 'sharp';
import { db, UPLOADS_DIR, logAuditEvent } from './db.ts';
import {
  AuthenticatedRequest,
  bumpPersistentRateLimit,
  checkPersistentRateLimit,
  clearRateLimit,
  clearSessionCookie,
  createAdminSession,
  createShortLivedChallengeToken,
  decryptSecret,
  encryptSecret,
  enforceAdminGateway,
  enforceAdminOrigin,
  enforcePublicOrigin,
  generateRecoveryCodes,
  generateTotpSetup,
  getClientIp,
  hashSessionToken,
  loginBackoffMs,
  peekPersistentRateLimit,
  recordFailedLoginAttempt,
  requireAdminAuth,
  requireOwnerRole,
  resetLoginFailures,
  revokeUserSessions,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  verifyShortLivedChallengeToken,
  verifyTotpCode,
} from './auth.ts';
import {
  answerCustomerQuery,
  extractTextFromUpload,
  getRagStatus,
  indexKnowledgeDocument,
  reindexAllKnowledgeDocuments,
} from './rag.ts';
import { buildBookingAlert, buildOrderAlert, sendAdminAlert } from './notify.ts';

export const apiRouter = Router();

// Admin responses contain customer PII and session-adjacent data: never cache them.
function adminNoStore(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
}

// Constant-cost comparison for unknown usernames so login timing does not leak
// whether an account exists.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('kundan-gold-dummy-password', 12);
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Unauthenticated chat is CPU-bound; bound how many run at once.
let activeChats = 0;
const MAX_CONCURRENT_CHATS = Math.max(1, Number(process.env.MAX_CONCURRENT_CHATS || 2));

// ==========================================
// Helper: Magic-byte verification for uploaded images
// ==========================================
function detectImageTypeFromBuffer(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const uploadImageMulter = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
});

const uploadKbDocMulter = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});

// ==========================================
// ZOD SCHEMAS
// ==========================================
const AdminLoginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(128),
});

const TotpVerifySchema = z.object({
  challengeToken: z.string().min(10).max(512),
  code: z.string().trim().min(6).max(20),
});

const BookingSchema = z.object({
  customerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  customerPhone: z.string().trim().regex(/^[0-9+()-\s]{10,20}$/, 'Valid phone number required (at least 10 digits)'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'),
  timeSlot: z.string().trim().min(3).max(100),
  interest: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const OrderItemSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(50),
  selectedSize: z.string().trim().max(50).optional().nullable(),
});

const CreateOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  customerPhone: z.string().trim().regex(/^[0-9+()-\s]{10,20}$/, 'Valid phone number required'),
  customerAddress: z.string().trim().max(500).optional().nullable(),
  items: z.array(OrderItemSchema).min(1, 'At least one product is required').max(10, 'At most 10 products per order'),
  paymentMethod: z.enum(['showroom', 'upi_advance', 'whatsapp']),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const CustomInquirySchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().regex(/^[0-9+()-\s]{10,20}$/),
  metalType: z.enum(['Gold', 'Silver']),
  purity: z.string().trim().min(2).max(10),
  approxWeightGrams: z.number().positive().max(1000).optional().nullable(),
  budgetInr: z.number().positive().max(10000000).optional().nullable(),
  description: z.string().trim().min(5).max(2000),
});

const ProductMutationSchema = z.object({
  id: z.string().trim().min(3).max(50).optional(),
  name: z.string().trim().min(2).max(150),
  metal: z.enum(['Gold', 'Silver']),
  category: z.string().trim().min(2).max(100),
  purity: z.string().trim().min(2).max(20),
  weight: z.string().trim().min(1).max(100),
  weightInGrams: z.number().positive().max(5000),
  size: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().min(5).max(3000),
  images: z
    .array(
      z
        .string()
        .max(500)
        .regex(/^\/(?!\/)/, 'Images must be same-origin /uploads or /assets paths')
    )
    .min(1),
  imageAlts: z.array(z.string().trim().max(300)).optional().default([]),
  collections: z.array(z.string().trim()).default([]),
  isPlaceholder: z.boolean().default(false),
  isInStock: z.boolean().default(true),
  makingChargePercent: z.number().min(0).max(50).default(12),
  stockQty: z.number().int().min(0).max(10000).default(1),
  sku: z.string().trim().max(60).optional().nullable(),
});

const RateSettingsSchema = z.object({
  gold24kBuy: z.number().positive(),
  gold24kSell: z.number().positive(),
  silverFine999Buy: z.number().positive(),
  silverFine999Sell: z.number().positive(),
  useLiveApi: z.boolean(),
  markupPercent: z.number().min(0).max(50),
});

const ChatQuerySchema = z.object({
  question: z.string().trim().min(2, 'Please type a question.').max(600),
});

function generateUniqueId(prefix: string): string {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${Date.now().toString().slice(-4)}${rand}`;
}

function mapProductRow(r: any) {
  const images: string[] = JSON.parse(r.images || '[]');
  const rawAlts: string[] = JSON.parse(r.image_alts || '[]');
  const imageAlts = images.map(
    (_, idx) =>
      rawAlts[idx]?.trim() ||
      `${r.name} — ${r.purity} ${r.metal} ${r.category} (${r.weight}), Kundan Gold Kalyan West`
  );
  return {
    id: r.id,
    name: r.name,
    metal: r.metal,
    category: r.category,
    purity: r.purity,
    weight: r.weight,
    weightInGrams: r.weight_in_grams,
    size: r.size,
    description: r.description,
    images,
    imageAlts,
    collections: JSON.parse(r.collections || '[]'),
    isPlaceholder: Boolean(r.is_placeholder),
    isInStock: Boolean(r.is_in_stock),
    makingChargePercent: Number(r.making_charge_percent ?? 12),
    stockQty: Number(r.stock_qty ?? 1),
    sku: r.sku || r.id,
    createdAt: r.created_at,
    updatedAt: r.updated_at || r.created_at,
  };
}

function getEffectiveBullionRates() {
  const rateRow = db.prepare('SELECT * FROM rate_settings WHERE id = ?').get('global') as any;
  const gold24k = Number(rateRow?.gold_24k_buy || 8650);
  const silver999 = Number(rateRow?.silver_fine999_buy || 98.5);
  return { gold24k, silver999, rateRow };
}

function computeProductValuation(
  metal: string,
  purity: string,
  weightGrams: number,
  makingPercent: number,
  gold24k: number,
  silver999: number
): number {
  let gramRate = 0;
  if (metal === 'Gold') {
    if (purity === '24K') gramRate = gold24k;
    else if (purity === '22K') gramRate = (gold24k * 22) / 24;
    else if (purity === '18K') gramRate = (gold24k * 18) / 24;
    else gramRate = (gold24k * 22) / 24;
  } else {
    gramRate = purity === '999' ? silver999 : silver999 * 0.925;
  }
  const base = gramRate * weightGrams;
  const withMaking = base * (1 + (makingPercent || 0) / 100);
  return Math.round(withMaking * 1.03); // Includes 3% Indian Jewellery GST
}

// ==========================================
// PUBLIC ENDPOINTS (Customer Storefront)
// ==========================================

apiRouter.get('/health', (_req: Request, res: Response) => {
  let dbOk = false;
  try {
    db.prepare('SELECT 1').get();
    dbOk = true;
  } catch {
    dbOk = false;
  }
  const rag = getRagStatus();
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    service: 'kundan-gold-api',
    db: dbOk ? 'ok' : 'error',
    rag: {
      model: rag.modelId,
      modelStatus: rag.modelStatus,
      documents: rag.activeDocuments,
      chunks: rag.indexedChunks,
      externalApiCalls: rag.externalApiCalls,
    },
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/products', (req: Request, res: Response) => {
  try {
    const { metal, category, inStockOnly } = req.query;
    let query = 'SELECT * FROM products WHERE 1=1';
    const params: any[] = [];

    if (metal && typeof metal === 'string') {
      query += ' AND metal = ?';
      params.push(metal);
    }
    if (category && typeof category === 'string') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (inStockOnly === 'true') {
      query += ' AND is_in_stock = 1';
    }
    query += ' ORDER BY created_at DESC';

    const rows = db.prepare(query).all(...params) as any[];
    const products = rows.map(mapProductRow);
    return res.json({ success: true, count: products.length, products });
  } catch {
    return res.status(500).json({ error: 'Failed to query catalogue products' });
  }
});

apiRouter.get('/products/:id', (req: Request, res: Response) => {
  try {
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;
    if (!row) return res.status(404).json({ error: 'Product not found' });
    return res.json({ success: true, product: mapProductRow(row) });
  } catch {
    return res.status(500).json({ error: 'Failed to load product' });
  }
});

apiRouter.post('/bookings', enforcePublicOrigin, (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const rl = checkPersistentRateLimit(`booking:${clientIp}`, 20, 60 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many booking requests. Please wait a while before trying again.' });
  }

  const parseResult = BookingSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: parseResult.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  const { customerName, customerPhone, date, timeSlot, interest, notes } = parseResult.data;
  const bookingDate = new Date(`${date}T00:00:00`);
  if (bookingDate.getDay() === 1) {
    return res.status(400).json({
      error: 'Kundan Gold showroom is closed on Mondays. Please choose Tuesday through Sunday.',
    });
  }

  const id = generateUniqueId('KG-VISIT');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO bookings (id, customer_name, customer_phone, date, time_slot, interest, notes, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(id, customerName, customerPhone, date, timeSlot, interest, notes || null, now);

  // Push the appointment to the owner's phone; never blocks or fails the booking.
  void sendAdminAlert(
    buildBookingAlert({ id, customerName, customerPhone, date, timeSlot, interest, notes })
  ).catch((err) => console.warn('[admin-alert] booking alert failed:', err));

  return res.status(201).json({
    success: true,
    message: 'Visit booking successfully confirmed and scheduled.',
    booking: { id, customerName, customerPhone, date, timeSlot, interest, status: 'pending', createdAt: now },
  });
});

apiRouter.post('/orders', enforcePublicOrigin, (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const rl = checkPersistentRateLimit(`order:${clientIp}`, 20, 60 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many order attempts. Please try again later.' });
  }

  const parseResult = CreateOrderSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: parseResult.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  const { customerName, customerPhone, customerAddress, items, paymentMethod, notes } = parseResult.data;
  const { gold24k, silver999 } = getEffectiveBullionRates();

  let totalWeightGrams = 0;
  let totalEstimatedAmount = 0;
  const orderItemsDetails: any[] = [];

  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId) as any;
    if (!product) {
      return res.status(404).json({ error: `Product ID not found: ${item.productId}` });
    }
    if (!product.is_in_stock) {
      return res.status(400).json({ error: `${product.name} is currently out of stock.` });
    }

    const available = Number(product.stock_qty ?? 0);
    if (available > 0 && item.quantity > available) {
      return res.status(400).json({ error: `Only ${available} unit(s) of ${product.name} remain in stock.` });
    }

    const weight = Number(product.weight_in_grams);
    const qty = item.quantity;
    const makingPct = Number(product.making_charge_percent ?? 12);
    totalWeightGrams += weight * qty;

    const unitEstimatedPrice = computeProductValuation(
      product.metal,
      product.purity,
      weight,
      makingPct,
      gold24k,
      silver999
    );
    const estimatedItemTotal = unitEstimatedPrice * qty;
    totalEstimatedAmount += estimatedItemTotal;

    orderItemsDetails.push({
      productId: product.id,
      productName: product.name,
      metal: product.metal,
      purity: product.purity,
      weightInGrams: weight,
      makingChargePercent: makingPct,
      quantity: qty,
      selectedSize: item.selectedSize || product.size || null,
      unitEstimatedPrice,
      totalEstimatedPrice: estimatedItemTotal,
    });
  }

  const orderId = generateUniqueId('KG-ORD');
  const now = new Date().toISOString();

  // Stock is decremented atomically with the order insert, so concurrent orders
  // cannot oversell the last piece.
  const placeOrder = db.transaction(() => {
    for (const item of items) {
      db.prepare(
        `UPDATE products
            SET stock_qty = MAX(stock_qty - ?, 0),
                is_in_stock = CASE WHEN stock_qty - ? <= 0 THEN 0 ELSE is_in_stock END
          WHERE id = ?`
      ).run(item.quantity, item.quantity, item.productId);
    }

    db.prepare(`
      INSERT INTO orders (
        id, customer_name, customer_phone, customer_address, items_json,
        total_weight_grams, total_estimated_amount, payment_method, payment_status,
        order_status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_verification', 'new', ?, ?)
    `).run(
      orderId,
      customerName,
      customerPhone,
      customerAddress || null,
      JSON.stringify(orderItemsDetails),
      Number(totalWeightGrams.toFixed(2)),
      totalEstimatedAmount,
      paymentMethod,
      notes || null,
      now
    );
  });
  placeOrder();

  // Push the reservation, item by item, to the owner's phone.
  void sendAdminAlert(
    buildOrderAlert({
      orderId,
      customerName,
      customerPhone,
      items: orderItemsDetails,
      totalWeightGrams: Number(totalWeightGrams.toFixed(2)),
      totalEstimatedAmount,
      paymentMethod,
      notes,
    })
  ).catch((err) => console.warn('[admin-alert] order alert failed:', err));

  return res.status(201).json({
    success: true,
    message: 'Order placed successfully. Showroom team will verify design and lock your rate.',
    order: {
      orderId,
      customerName,
      customerPhone,
      items: orderItemsDetails,
      totalWeightGrams: Number(totalWeightGrams.toFixed(2)),
      totalEstimatedAmount,
      paymentMethod,
      paymentStatus: 'pending_verification',
      orderStatus: 'new',
      createdAt: now,
    },
  });
});

apiRouter.get('/orders/:id', (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const rl = checkPersistentRateLimit(`order-lookup:${clientIp}`, 30, 15 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many order lookups. Please try again later.' });
  }

  const { id } = req.params;
  const { phone } = req.query;

  if (!phone || typeof phone !== 'string') {
    return res.status(400).json({
      error: 'Security verification required: Please provide customer phone number to verify ownership of this order.',
    });
  }

  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as any;
  if (!row) return res.status(404).json({ error: 'Order not found' });

  const cleanQueryPhone = phone.replace(/\D/g, '');
  const cleanOrderPhone = String(row.customer_phone || '').replace(/\D/g, '');
  // Exact match on the full national number (last 10 digits covers +91 style
  // prefixes). A suffix-only guess must not unlock the record, and mismatches
  // return 404 so the endpoint cannot confirm that an order id exists.
  const queryTail = cleanQueryPhone.slice(-10);
  const orderTail = cleanOrderPhone.slice(-10);
  if (!queryTail || queryTail.length < 10 || queryTail !== orderTail) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  return res.json({
    success: true,
    order: {
      id: row.id,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      items: JSON.parse(row.items_json || '[]'),
      totalWeightGrams: row.total_weight_grams,
      totalEstimatedAmount: row.total_estimated_amount,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      orderStatus: row.order_status,
      createdAt: row.created_at,
    },
  });
});

apiRouter.post('/custom-inquiries', enforcePublicOrigin, (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const rl = checkPersistentRateLimit(`inquiry:${clientIp}`, 15, 60 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many custom inquiries. Please try again later.' });
  }

  const parseResult = CustomInquirySchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: parseResult.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  const data = parseResult.data;
  const id = generateUniqueId('KG-INQ');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO custom_inquiries (
      id, customer_name, customer_phone, metal_type, purity,
      approx_weight_grams, budget_inr, description, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    data.customerName,
    data.customerPhone,
    data.metalType,
    data.purity,
    data.approxWeightGrams || null,
    data.budgetInr || null,
    data.description,
    now
  );

  return res.status(201).json({
    success: true,
    message: 'Bespoke custom enquiry registered successfully.',
    inquiryId: id,
  });
});

// Zero-API-Call Local RAG Customer Concierge
apiRouter.post('/chat', enforcePublicOrigin, async (req: Request, res: Response) => {
  if (activeChats >= MAX_CONCURRENT_CHATS) {
    res.setHeader('Retry-After', '2');
    return res.status(503).json({ error: 'The showroom assistant is busy. Please retry in a moment.' });
  }
  activeChats += 1;

  const clientIp = getClientIp(req);
  const rl = checkPersistentRateLimit(`chat:${clientIp}`, 40, 15 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Chat rate limit reached. Please try again in a few minutes.' });
  }

  const parseResult = ChatQuerySchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ error: 'Please provide a valid question (2–600 characters).' });
  }

  try {
    const result = await answerCustomerQuery(parseResult.data.question, { logQuery: true });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to process your question.' });
  } finally {
    activeChats = Math.max(0, activeChats - 1);
  }
});

// ==========================================
// ISOLATED ADMIN ERP ENDPOINTS (/api/admin/*)
// ==========================================
apiRouter.use('/admin', enforceAdminGateway, enforceAdminOrigin, adminNoStore);

// 1. Login Step 1 (Password + Persistent Brute-Force Lockout)
apiRouter.post('/admin/login', async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const ipRl = peekPersistentRateLimit(`admin-ip:${clientIp}`, 8, 15 * 60 * 1000);
  if (!ipRl.allowed) {
    logAuditEvent({
      actor: req.body?.username || 'unknown',
      action: 'LOGIN_IP_RATE_LIMITED',
      ipAddress: clientIp,
    });
    return res.status(429).json({
      error: `Security Lockout: Too many login attempts from this IP. Retry in ${ipRl.retryAfterSec}s.`,
    });
  }

  const parseResult = AdminLoginSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const { username, password } = parseResult.data;
  const identityKey = `login-fail:${clientIp}:${username}`;

  const identityRl = peekPersistentRateLimit(identityKey, 50, 15 * 60 * 1000);
  if (!identityRl.allowed) {
    return res.status(429).json({
      error: `Too many failed attempts for this account from this address. Retry in ${identityRl.retryAfterSec}s.`,
    });
  }

  const user = db
    .prepare(
      'SELECT username, password_hash, role, display_name, totp_enabled, is_active, failed_attempts FROM admin_users WHERE username = ?'
    )
    .get(username) as any;

  // Compare even for unknown accounts so response timing cannot confirm usernames.
  const passwordOk = bcrypt.compareSync(password, user?.password_hash || DUMMY_PASSWORD_HASH);

  if (!user || user.is_active !== 1 || !passwordOk) {
    bumpPersistentRateLimit(`admin-ip:${clientIp}`, 8, 15 * 60 * 1000);
    const failures = bumpPersistentRateLimit(identityKey, 50, 15 * 60 * 1000);
    if (user) recordFailedLoginAttempt(username);
    logAuditEvent({
      actor: username,
      role: user?.role || null,
      action: user ? 'LOGIN_FAILED_BAD_PASSWORD' : 'LOGIN_FAILED_UNKNOWN_USER',
      ipAddress: clientIp,
    });
    await delay(loginBackoffMs(failures));
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  // If 2FA is enabled, require TOTP step before issuing session cookie
  if (user.totp_enabled === 1) {
    const challengeToken = createShortLivedChallengeToken(user.username);
    return res.json({
      success: true,
      requiresTotp: true,
      challengeToken,
      message: 'Enter your 6-digit Authenticator code or one-time recovery code.',
    });
  }

  clearRateLimit(`admin-ip:${clientIp}`);
  clearRateLimit(`login-fail:${clientIp}:${user.username}`);
  resetLoginFailures(user.username);
  const { token, csrfToken, expiresAt } = createAdminSession(user.username, user.role, req);
  setSessionCookie(res, token, req);

  logAuditEvent({
    actor: user.username,
    role: user.role,
    action: 'LOGIN_SUCCESS',
    ipAddress: clientIp,
    details: { totpUsed: false },
  });

  return res.json({
    success: true,
    requiresTotp: false,
    csrfToken,
    expiresAt,
    user: {
      username: user.username,
      role: user.role,
      displayName: user.display_name || user.username,
      totpEnabled: false,
    },
  });
});

// 2. Login Step 2 (TOTP 2FA or Recovery Code Verification)
apiRouter.post('/admin/login/verify-totp', async (req: Request, res: Response) => {
  const clientIp = getClientIp(req);
  const rl = checkPersistentRateLimit(`admin-totp:${clientIp}`, 8, 15 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many 2FA attempts. Please wait 15 minutes.' });
  }

  const parsed = TotpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Challenge token and 6-digit code are required.' });
  }

  const username = verifyShortLivedChallengeToken(parsed.data.challengeToken);
  if (!username) {
    return res.status(401).json({ error: '2FA challenge expired. Please sign in again.' });
  }

  const user = db
    .prepare('SELECT username, role, display_name, totp_secret, totp_enabled, recovery_codes_hash, is_active FROM admin_users WHERE username = ?')
    .get(username) as any;

  if (!user || user.is_active !== 1 || !user.totp_enabled || !user.totp_secret) {
    return res.status(401).json({ error: 'Invalid 2FA state.' });
  }

  let verified = verifyTotpCode(decryptSecret(user.totp_secret), parsed.data.code);

  // Check one-time recovery code fallback
  if (!verified) {
    const hashes: string[] = JSON.parse(user.recovery_codes_hash || '[]');
    const codeUpper = parsed.data.code.trim().toUpperCase();
    const matchIdx = hashes.findIndex((h) => bcrypt.compareSync(codeUpper, h));
    if (matchIdx >= 0) {
      verified = true;
      hashes.splice(matchIdx, 1);
      db.prepare('UPDATE admin_users SET recovery_codes_hash = ? WHERE username = ?').run(
        JSON.stringify(hashes),
        username
      );
      logAuditEvent({ actor: username, role: user.role, action: 'LOGIN_RECOVERY_CODE_USED', ipAddress: clientIp });
    }
  }

  if (!verified) {
    const failures = bumpPersistentRateLimit(`login-fail:${clientIp}:${username}`, 50, 15 * 60 * 1000);
    recordFailedLoginAttempt(username);
    logAuditEvent({ actor: username, role: user.role, action: 'LOGIN_2FA_FAILED', ipAddress: clientIp });
    await delay(loginBackoffMs(failures));
    return res.status(401).json({ error: 'Invalid Authenticator or recovery code.' });
  }

  clearRateLimit(`admin-ip:${clientIp}`);
  clearRateLimit(`admin-totp:${clientIp}`);
  resetLoginFailures(user.username);

  const { token, csrfToken, expiresAt } = createAdminSession(user.username, user.role, req);
  setSessionCookie(res, token, req);

  logAuditEvent({
    actor: user.username,
    role: user.role,
    action: 'LOGIN_SUCCESS_2FA',
    ipAddress: clientIp,
  });

  return res.json({
    success: true,
    csrfToken,
    expiresAt,
    user: {
      username: user.username,
      role: user.role,
      displayName: user.display_name || user.username,
      totpEnabled: true,
    },
  });
});

// 3. Session Check & Logout
apiRouter.get('/admin/me', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.json({
    success: true,
    authenticated: true,
    user: {
      username: req.adminUser!.username,
      role: req.adminUser!.role,
      displayName: req.adminUser!.displayName,
      totpEnabled: req.adminUser!.totpEnabled,
    },
    csrfToken: req.adminUser!.csrfToken,
  });
});

apiRouter.post('/admin/logout', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const cookieToken = String(req.cookies?.[SESSION_COOKIE_NAME] || '');
  const bearerToken =
    process.env.ALLOW_BEARER_AUTH === 'true' && req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.substring(7).trim()
      : '';
  const token = cookieToken || bearerToken;
  if (token) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(hashSessionToken(token));
  }
  clearSessionCookie(res, req);
  logAuditEvent({ actor: req.adminUser!.username, role: req.adminUser!.role, action: 'LOGOUT', ipAddress: getClientIp(req) });
  return res.json({ success: true, message: 'Signed out securely.' });
});

// 4. TOTP 2FA Enrollment & Password Change
const pendingTotpSecrets = new Map<string, { secret: string; expiresAt: number }>();

apiRouter.post('/admin/2fa/setup', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const account = db
    .prepare('SELECT password_hash FROM admin_users WHERE username = ?')
    .get(req.adminUser!.username) as { password_hash: string } | undefined;
  if (!account || !currentPassword || !bcrypt.compareSync(currentPassword, account.password_hash)) {
    return res.status(401).json({ error: 'Current password is required to enroll 2FA.' });
  }
  const setup = await generateTotpSetup(req.adminUser!.username);
  pendingTotpSecrets.set(req.adminUser!.username, {
    secret: setup.secret,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  return res.json({
    success: true,
    secret: setup.secret,
    otpauthUri: setup.otpauthUri,
    qrSvg: setup.qrSvg,
  });
});

apiRouter.post('/admin/2fa/enable', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const code = String(req.body?.code || '').trim();
  const pending = pendingTotpSecrets.get(req.adminUser!.username);
  if (!pending || Date.now() > pending.expiresAt) {
    return res.status(400).json({ error: '2FA setup session expired. Generate a new QR code.' });
  }
  if (!verifyTotpCode(pending.secret, code)) {
    return res.status(400).json({ error: 'Verification code did not match. Check your Authenticator app clock.' });
  }

  const recovery = generateRecoveryCodes();
  db.prepare(`
    UPDATE admin_users SET totp_secret = ?, totp_enabled = 1, recovery_codes_hash = ? WHERE username = ?
  `).run(encryptSecret(pending.secret), JSON.stringify(recovery.hashed), req.adminUser!.username);
  pendingTotpSecrets.delete(req.adminUser!.username);

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'TOTP_2FA_ENABLED',
    ipAddress: getClientIp(req),
  });

  return res.json({
    success: true,
    message: 'TOTP 2FA is now active on your account.',
    recoveryCodes: recovery.plain,
  });
});

apiRouter.post('/admin/2fa/disable', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { password, code } = req.body || {};
  const user = db.prepare('SELECT password_hash, totp_secret FROM admin_users WHERE username = ?').get(req.adminUser!.username) as any;
  if (!user || !password || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (user.totp_secret && !verifyTotpCode(decryptSecret(user.totp_secret), String(code || ''))) {
    return res.status(401).json({ error: 'Valid 6-digit Authenticator code required to disable 2FA.' });
  }
  db.prepare("UPDATE admin_users SET totp_secret = NULL, totp_enabled = 0, recovery_codes_hash = '[]' WHERE username = ?").run(
    req.adminUser!.username
  );
  logAuditEvent({ actor: req.adminUser!.username, role: req.adminUser!.role, action: 'TOTP_2FA_DISABLED', ipAddress: getClientIp(req) });
  return res.json({ success: true, message: '2FA disabled.' });
});

apiRouter.post('/admin/change-password', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 12) {
    return res.status(400).json({ error: 'New password must be at least 12 characters long.' });
  }
  const user = db.prepare('SELECT password_hash FROM admin_users WHERE username = ?').get(req.adminUser!.username) as any;
  if (!user || !bcrypt.compareSync(String(currentPassword), user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  const newHash = bcrypt.hashSync(String(newPassword), 12);
  db.prepare('UPDATE admin_users SET password_hash = ? WHERE username = ?').run(newHash, req.adminUser!.username);
  // A password change invalidates every other session for this account.
  revokeUserSessions(
    req.adminUser!.username,
    String(req.cookies?.[SESSION_COOKIE_NAME] || '') || undefined
  );
  logAuditEvent({ actor: req.adminUser!.username, role: req.adminUser!.role, action: 'PASSWORD_CHANGED', ipAddress: getClientIp(req) });
  return res.json({ success: true, message: 'Password updated successfully.' });
});

// 5. Real ERP Analytics (100% live SQLite queries, zero dummy metrics)
apiRouter.get('/admin/erp-analytics', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const { gold24k, silver999, rateRow } = getEffectiveBullionRates();
  const products = db.prepare('SELECT * FROM products').all() as any[];
  const orders = db.prepare('SELECT * FROM orders ORDER BY created_at ASC').all() as any[];
  const bookings = db.prepare('SELECT * FROM bookings').all() as any[];
  const inquiries = db.prepare('SELECT * FROM custom_inquiries').all() as any[];
  const chatLogs = db.prepare('SELECT * FROM chat_logs ORDER BY created_at DESC LIMIT 200').all() as any[];

  let totalStockUnits = 0;
  let totalGoldGrams = 0;
  let totalSilverGrams = 0;
  let inventoryValuationInr = 0;
  let inStockProducts = 0;
  let outOfStockProducts = 0;

  const metalPurityMap = new Map<string, { metal: string; purity: string; productCount: number; stockUnits: number; totalGrams: number; valuationInr: number }>();
  const categoryMap = new Map<string, { category: string; count: number; totalGrams: number; valuationInr: number }>();
  const lowStockProducts: any[] = [];

  for (const p of products) {
    const qty = Number(p.stock_qty ?? (p.is_in_stock ? 1 : 0));
    const inStock = Boolean(p.is_in_stock) && qty > 0;
    if (inStock) inStockProducts++;
    else outOfStockProducts++;

    if (!inStock || qty <= 1) {
      lowStockProducts.push({
        id: p.id,
        name: p.name,
        metal: p.metal,
        purity: p.purity,
        stockQty: qty,
        isInStock: Boolean(p.is_in_stock),
      });
    }

    const grams = Number(p.weight_in_grams || 0);
    const activeUnits = inStock ? qty : 0;
    const totalItemGrams = grams * activeUnits;
    const unitVal = computeProductValuation(
      p.metal,
      p.purity,
      grams,
      Number(p.making_charge_percent ?? 12),
      gold24k,
      silver999
    );
    const totalItemVal = unitVal * activeUnits;

    totalStockUnits += activeUnits;
    if (p.metal === 'Gold') totalGoldGrams += totalItemGrams;
    else totalSilverGrams += totalItemGrams;
    inventoryValuationInr += totalItemVal;

    const mpKey = `${p.metal}|${p.purity}`;
    const existingMp = metalPurityMap.get(mpKey) || {
      metal: p.metal,
      purity: p.purity,
      productCount: 0,
      stockUnits: 0,
      totalGrams: 0,
      valuationInr: 0,
    };
    existingMp.productCount += 1;
    existingMp.stockUnits += activeUnits;
    existingMp.totalGrams = Number((existingMp.totalGrams + totalItemGrams).toFixed(2));
    existingMp.valuationInr += totalItemVal;
    metalPurityMap.set(mpKey, existingMp);

    const existingCat = categoryMap.get(p.category) || {
      category: p.category,
      count: 0,
      totalGrams: 0,
      valuationInr: 0,
    };
    existingCat.count += 1;
    existingCat.totalGrams = Number((existingCat.totalGrams + totalItemGrams).toFixed(2));
    existingCat.valuationInr += totalItemVal;
    categoryMap.set(p.category, existingCat);
  }

  // Orders & Revenue Time-Series (Real SQLite rows only)
  let totalRevenue = 0;
  let newOrders = 0;
  let activeCraftingOrders = 0;
  let completedOrders = 0;
  let pendingAdvanceOrders = 0;
  let totalWeightSoldGrams = 0;

  const orderStatusCounts: Record<string, number> = {
    new: 0,
    confirmed: 0,
    in_crafting: 0,
    ready_for_pickup: 0,
    completed: 0,
    cancelled: 0,
  };
  const dailyMap = new Map<string, { date: string; orders: number; revenue: number; weightGrams: number }>();

  for (const o of orders) {
    orderStatusCounts[o.order_status] = (orderStatusCounts[o.order_status] || 0) + 1;
    if (o.order_status === 'new') newOrders++;
    if (o.order_status === 'confirmed' || o.order_status === 'in_crafting' || o.order_status === 'ready_for_pickup') {
      activeCraftingOrders++;
    }
    if (o.order_status === 'completed') completedOrders++;
    if (o.payment_status === 'pending_verification' && o.order_status !== 'cancelled') pendingAdvanceOrders++;

    if (o.order_status !== 'cancelled' && o.payment_status !== 'cancelled') {
      totalRevenue += Number(o.total_estimated_amount || 0);
      totalWeightSoldGrams += Number(o.total_weight_grams || 0);
      const dayKey = String(o.created_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
      const d = dailyMap.get(dayKey) || { date: dayKey, orders: 0, revenue: 0, weightGrams: 0 };
      d.orders += 1;
      d.revenue += Number(o.total_estimated_amount || 0);
      d.weightGrams = Number((d.weightGrams + Number(o.total_weight_grams || 0)).toFixed(2));
      dailyMap.set(dayKey, d);
    }
  }

  // Chatbot / RAG Real Analytics
  const totalChats = chatLogs.length;
  const fallbackChats = chatLogs.filter((c) => c.was_fallback === 1).length;
  const avgConfidence =
    totalChats > 0 ? Number((chatLogs.reduce((a, c) => a + Number(c.confidence || 0), 0) / totalChats).toFixed(2)) : 0;
  const intentCounts = new Map<string, number>();
  for (const c of chatLogs) {
    const k = c.top_intent || 'unknown';
    intentCounts.set(k, (intentCounts.get(k) || 0) + 1);
  }
  const unansweredQueries = chatLogs
    .filter((c) => c.was_fallback === 1 || Number(c.confidence) < 0.35)
    .slice(0, 8)
    .map((c) => ({ question: c.question, confidence: c.confidence, createdAt: c.created_at }));

  return res.json({
    success: true,
    kpis: {
      totalProducts: products.length,
      inStockProducts,
      outOfStockProducts,
      totalStockUnits,
      totalGoldGrams: Number(totalGoldGrams.toFixed(2)),
      totalSilverGrams: Number(totalSilverGrams.toFixed(2)),
      inventoryValuationInr,
      totalOrders: orders.length,
      newOrders,
      activeCraftingOrders,
      completedOrders,
      pendingAdvanceOrders,
      totalRevenue,
      totalWeightSoldGrams: Number(totalWeightSoldGrams.toFixed(2)),
      totalBookings: bookings.length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      totalInquiries: inquiries.length,
      pendingInquiries: inquiries.filter((i) => i.status === 'pending').length,
    },
    ratesSnapshot: {
      gold24k,
      silver999,
      useLiveApi: Boolean(rateRow?.use_live_api),
      lastUpdated: rateRow?.last_updated || null,
    },
    inventoryByMetalPurity: Array.from(metalPurityMap.values()),
    inventoryByCategory: Array.from(categoryMap.values()).sort((a, b) => b.valuationInr - a.valuationInr),
    orderStatusCounts,
    revenueTimeseries: Array.from(dailyMap.values()).slice(-14),
    lowStockProducts: lowStockProducts.slice(0, 12),
    chatAnalytics: {
      totalQueries: totalChats,
      fallbackCount: fallbackChats,
      resolvedRate: totalChats > 0 ? Math.round(((totalChats - fallbackChats) / totalChats) * 100) : 100,
      avgConfidence,
      intents: Array.from(intentCounts.entries()).map(([intent, count]) => ({ intent, count })),
      unansweredQueries,
      ragStatus: getRagStatus(),
    },
  });
});

// 6. Bookings, Orders & Custom Inquiries CRUD
apiRouter.get('/admin/bookings', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const status = req.query.status as string | undefined;
  const rows = status
    ? db.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY created_at DESC').all(status)
    : db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all();
  return res.json({ success: true, count: rows.length, bookings: rows });
});

apiRouter.patch('/admin/bookings/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { status } = req.body || {};
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid booking status' });
  }
  const info = db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Booking not found' });
  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'BOOKING_STATUS_UPDATED',
    targetType: 'booking',
    targetId: String(req.params.id),
    ipAddress: getClientIp(req),
    details: { status },
  });
  return res.json({ success: true, message: `Booking status updated to ${status}` });
});

apiRouter.get('/admin/orders', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as any[];
  const orders = rows.map((r) => ({ ...r, items: JSON.parse(r.items_json || '[]') }));
  return res.json({ success: true, count: orders.length, orders });
});

apiRouter.patch('/admin/orders/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { orderStatus, paymentStatus } = req.body || {};
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const allowedOrderStatuses = ['new', 'confirmed', 'in_crafting', 'ready_for_pickup', 'completed', 'cancelled'];
  if (orderStatus && allowedOrderStatuses.includes(orderStatus)) {
    const items = JSON.parse(order.items_json || '[]') as Array<{ productId: string; quantity: number }>;
    const wasCancelled = order.order_status === 'cancelled';
    const willBeCancelled = orderStatus === 'cancelled';

    // Cancelling returns reserved stock; re-opening a cancelled order takes it
    // back. Both happen in the same transaction as the status change.
    const applyOrderStatus = db.transaction(() => {
      if (willBeCancelled && !wasCancelled) {
        const restore = db.prepare(
          'UPDATE products SET stock_qty = stock_qty + ?, is_in_stock = 1 WHERE id = ?'
        );
        for (const item of items) restore.run(Number(item.quantity) || 0, item.productId);
      } else if (!willBeCancelled && wasCancelled) {
        const reconsume = db.prepare(
          `UPDATE products
              SET stock_qty = MAX(stock_qty - ?, 0),
                  is_in_stock = CASE WHEN stock_qty - ? <= 0 THEN 0 ELSE is_in_stock END
            WHERE id = ?`
        );
        for (const item of items) {
          const qty = Number(item.quantity) || 0;
          reconsume.run(qty, qty, item.productId);
        }
      }
      db.prepare('UPDATE orders SET order_status = ? WHERE id = ?').run(orderStatus, req.params.id);
    });
    applyOrderStatus();
  }
  if (paymentStatus && ['pending_verification', 'advance_paid', 'paid_at_showroom', 'cancelled'].includes(paymentStatus)) {
    db.prepare('UPDATE orders SET payment_status = ? WHERE id = ?').run(paymentStatus, req.params.id);
  }
  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'ORDER_UPDATED',
    targetType: 'order',
    targetId: String(req.params.id),
    ipAddress: getClientIp(req),
    details: { orderStatus, paymentStatus },
  });
  return res.json({ success: true, message: 'Order status updated successfully' });
});

apiRouter.get('/admin/inquiries', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM custom_inquiries ORDER BY created_at DESC').all();
  return res.json({ success: true, inquiries: rows });
});

apiRouter.patch('/admin/inquiries/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { status } = req.body || {};
  if (!['pending', 'contacted', 'quoted', 'accepted', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid inquiry status' });
  }
  const info = db.prepare('UPDATE custom_inquiries SET status = ? WHERE id = ?').run(status, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Inquiry not found' });
  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'INQUIRY_STATUS_UPDATED',
    targetType: 'inquiry',
    targetId: String(req.params.id),
    ipAddress: getClientIp(req),
    details: { status },
  });
  return res.json({ success: true, message: `Inquiry status updated to ${status}` });
});

// 7. Secure Multi-Image Upload + Product CRUD
apiRouter.post(
  '/admin/upload',
  requireAdminAuth,
  uploadImageMulter.array('images', 5),
  async (req: AuthenticatedRequest, res: Response) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'Please select at least one JPG, PNG, or WebP image (max 5MB).' });
    }

    const uploaded: Array<{ url: string; originalName: string }> = [];
    for (const f of files) {
      const ext = detectImageTypeFromBuffer(f.buffer);
      if (!ext) {
        return res.status(400).json({
          error: `Rejected "${f.originalname}": Only valid JPEG, PNG, or WebP image binaries are permitted.`,
        });
      }
      const safeName = `kg-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const dest = path.join(UPLOADS_DIR, safeName);
      // Re-encode so EXIF/metadata is stripped and an image/HTML polyglot cannot
      // survive the round trip. Anything undecodable is rejected.
      try {
        const pipeline = sharp(f.buffer, { failOn: 'error' }).rotate();
        const encoded =
          ext === 'png'
            ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
            : ext === 'webp'
              ? await pipeline.webp({ quality: 82 }).toBuffer()
              : await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
        fs.writeFileSync(dest, encoded);
      } catch {
        return res.status(400).json({
          error: `Rejected "${f.originalname}": the file is not a decodable image.`,
        });
      }
      uploaded.push({ url: `/uploads/${safeName}`, originalName: f.originalname });
    }

    logAuditEvent({
      actor: req.adminUser!.username,
      role: req.adminUser!.role,
      action: 'PRODUCT_IMAGES_UPLOADED',
      ipAddress: getClientIp(req),
      details: { files: uploaded.map((u) => u.url) },
    });

    return res.status(201).json({ success: true, files: uploaded });
  }
);

apiRouter.get('/admin/products', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all() as any[];
  return res.json({ success: true, count: rows.length, products: rows.map(mapProductRow) });
});

apiRouter.post('/admin/products', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const parseResult = ProductMutationSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ error: 'Validation failed', details: parseResult.error.issues });
  }

  const p = parseResult.data;
  const id = p.id || generateUniqueId(p.metal === 'Gold' ? 'KG-G' : 'KG-S');
  const now = new Date().toISOString();
  const normalizedAlts = p.images.map(
    (_, i) => p.imageAlts[i]?.trim() || `${p.name} — ${p.purity} ${p.metal} ${p.category} (${p.weight})`
  );

  db.prepare(`
    INSERT INTO products (
      id, name, metal, category, purity, weight, weight_in_grams, size,
      description, images, image_alts, collections, is_placeholder, is_in_stock,
      making_charge_percent, stock_qty, sku, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    p.name,
    p.metal,
    p.category,
    p.purity,
    p.weight,
    p.weightInGrams,
    p.size || null,
    p.description,
    JSON.stringify(p.images),
    JSON.stringify(normalizedAlts),
    JSON.stringify(p.collections),
    p.isPlaceholder ? 1 : 0,
    p.isInStock ? 1 : 0,
    p.makingChargePercent,
    p.stockQty,
    p.sku || id,
    now,
    now
  );

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'PRODUCT_CREATED',
    targetType: 'product',
    targetId: id,
    ipAddress: getClientIp(req),
    details: { name: p.name, metal: p.metal, purity: p.purity },
  });

  return res.status(201).json({ success: true, message: 'Product created successfully', id });
});

apiRouter.put('/admin/products/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const parseResult = ProductMutationSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ error: 'Validation failed', details: parseResult.error.issues });
  }

  const p = parseResult.data;
  const normalizedAlts = p.images.map(
    (_, i) => p.imageAlts[i]?.trim() || `${p.name} — ${p.purity} ${p.metal} ${p.category} (${p.weight})`
  );
  const now = new Date().toISOString();

  const info = db.prepare(`
    UPDATE products SET
      name = ?, metal = ?, category = ?, purity = ?, weight = ?, weight_in_grams = ?,
      size = ?, description = ?, images = ?, image_alts = ?, collections = ?,
      is_placeholder = ?, is_in_stock = ?, making_charge_percent = ?, stock_qty = ?, sku = ?, updated_at = ?
    WHERE id = ?
  `).run(
    p.name,
    p.metal,
    p.category,
    p.purity,
    p.weight,
    p.weightInGrams,
    p.size || null,
    p.description,
    JSON.stringify(p.images),
    JSON.stringify(normalizedAlts),
    JSON.stringify(p.collections),
    p.isPlaceholder ? 1 : 0,
    p.isInStock ? 1 : 0,
    p.makingChargePercent,
    p.stockQty,
    p.sku || req.params.id,
    now,
    req.params.id
  );

  if (info.changes === 0) return res.status(404).json({ error: 'Product not found' });

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'PRODUCT_UPDATED',
    targetType: 'product',
    targetId: String(req.params.id),
    ipAddress: getClientIp(req),
    details: { name: p.name, stockQty: p.stockQty, isInStock: p.isInStock },
  });

  return res.json({ success: true, message: 'Product updated successfully' });
});

apiRouter.delete('/admin/products/:id', requireAdminAuth, requireOwnerRole, (req: AuthenticatedRequest, res: Response) => {
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Product not found' });
  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'PRODUCT_DELETED',
    targetType: 'product',
    targetId: String(req.params.id),
    ipAddress: getClientIp(req),
  });
  return res.json({ success: true, message: 'Product removed from catalogue' });
});

// 8. Rate Settings
apiRouter.get('/admin/rates', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const rateRow = db.prepare('SELECT * FROM rate_settings WHERE id = ?').get('global');
  return res.json({ success: true, rates: rateRow });
});

apiRouter.post('/admin/rates', requireAdminAuth, requireOwnerRole, (req: AuthenticatedRequest, res: Response) => {
  const parseResult = RateSettingsSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ error: 'Validation failed', details: parseResult.error.issues });
  }

  const r = parseResult.data;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE rate_settings SET
      gold_24k_buy = ?, gold_24k_sell = ?, silver_fine999_buy = ?, silver_fine999_sell = ?,
      use_live_api = ?, markup_percent = ?, last_updated = ?
    WHERE id = 'global'
  `).run(
    r.gold24kBuy,
    r.gold24kSell,
    r.silverFine999Buy,
    r.silverFine999Sell,
    r.useLiveApi ? 1 : 0,
    r.markupPercent,
    now
  );

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'RATES_UPDATED',
    targetType: 'rate_settings',
    targetId: 'global',
    ipAddress: getClientIp(req),
    details: r,
  });

  return res.json({ success: true, message: 'Rate settings updated successfully' });
});

// 9. Knowledge Base & Local RAG Management
apiRouter.get('/admin/kb', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const docs = db
    .prepare(
      'SELECT id, title, doc_type, filename, chunk_count, embedding_model, is_active, created_by, created_at, updated_at, substr(source_text, 1, 240) as preview FROM kb_documents ORDER BY updated_at DESC'
    )
    .all();
  return res.json({ success: true, documents: docs, ragStatus: getRagStatus() });
});

apiRouter.get('/admin/kb/:id/chunks', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const chunks = db
    .prepare('SELECT id, chunk_index, heading, content, embedding_json IS NOT NULL as hasEmbedding FROM kb_chunks WHERE doc_id = ? ORDER BY chunk_index ASC')
    .all(req.params.id);
  return res.json({ success: true, chunks });
});

apiRouter.post(
  '/admin/kb/upload',
  requireAdminAuth,
  uploadKbDocMulter.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please select a PDF, TXT, MD, or CSV document.' });
      }
      const ext = (file.originalname.toLowerCase().split('.').pop() || '').trim();
      if (!['pdf', 'txt', 'md', 'csv'].includes(ext)) {
        return res.status(400).json({ error: 'Only PDF, TXT, MD, or CSV documents are accepted.' });
      }
      if (ext === 'pdf' && file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return res.status(400).json({ error: 'This file is not a valid PDF.' });
      }
      const title = String(req.body?.title || file.originalname.replace(/\.[^.]+$/, '')).trim().slice(0, 140);
      const docType = String(req.body?.docType || 'policy').trim().slice(0, 40);
      const text = await extractTextFromUpload(file.buffer, file.originalname);
      if (text.length < 20) {
        return res.status(400).json({ error: 'Could not extract readable text from this file.' });
      }

      const indexed = await indexKnowledgeDocument({
        title,
        docType,
        filename: file.originalname,
        sourceText: text,
        createdBy: req.adminUser!.username,
      });

      logAuditEvent({
        actor: req.adminUser!.username,
        role: req.adminUser!.role,
        action: 'KB_DOCUMENT_UPLOADED',
        targetType: 'kb_document',
        targetId: indexed.docId,
        ipAddress: getClientIp(req),
        details: { title, filename: file.originalname, chunks: indexed.chunkCount, model: indexed.modelUsed },
      });

      return res.status(201).json({ success: true, ...indexed });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Document upload failed.' });
    }
  }
);

apiRouter.post('/admin/kb/text', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { id, title, docType, sourceText } = req.body || {};
  if (!title || !sourceText || String(sourceText).trim().length < 20) {
    return res.status(400).json({ error: 'Title and at least 20 characters of document content are required.' });
  }

  const indexed = await indexKnowledgeDocument({
    id: id ? String(id) : undefined,
    title: String(title).trim().slice(0, 140),
    docType: String(docType || 'faq').trim().slice(0, 40),
    sourceText: String(sourceText).trim(),
    createdBy: req.adminUser!.username,
  });

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'KB_DOCUMENT_SAVED',
    targetType: 'kb_document',
    targetId: indexed.docId,
    ipAddress: getClientIp(req),
    details: { title, chunks: indexed.chunkCount },
  });

  return res.status(201).json({ success: true, ...indexed });
});

apiRouter.patch('/admin/kb/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { isActive } = req.body || {};
  const info = db.prepare('UPDATE kb_documents SET is_active = ?, updated_at = ? WHERE id = ?').run(
    isActive ? 1 : 0,
    new Date().toISOString(),
    req.params.id
  );
  if (info.changes === 0) return res.status(404).json({ error: 'Document not found' });
  return res.json({ success: true });
});

apiRouter.delete('/admin/kb/:id', requireAdminAuth, requireOwnerRole, (req: AuthenticatedRequest, res: Response) => {
  const info = db.prepare('DELETE FROM kb_documents WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Document not found' });
  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'KB_DOCUMENT_DELETED',
    targetType: 'kb_document',
    targetId: String(req.params.id),
    ipAddress: getClientIp(req),
  });
  return res.json({ success: true });
});

apiRouter.post('/admin/kb/reindex', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const summary = await reindexAllKnowledgeDocuments();
  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'KB_REINDEXED',
    ipAddress: getClientIp(req),
    details: summary,
  });
  return res.json({ success: true, ...summary });
});

apiRouter.post('/admin/kb/test', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const question = String(req.body?.question || '').trim();
  if (question.length < 2) return res.status(400).json({ error: 'Question required' });
  const result = await answerCustomerQuery(question, { logQuery: false });
  return res.json({ success: true, ...result });
});

// 10. Owner-Only User Management & Security Audit Log + CSV Exports
apiRouter.get('/admin/users', requireAdminAuth, requireOwnerRole, (_req: AuthenticatedRequest, res: Response) => {
  const users = db
    .prepare(
      'SELECT username, role, display_name, totp_enabled, is_active, failed_attempts, locked_until, last_login_at, created_at FROM admin_users ORDER BY role ASC, created_at ASC'
    )
    .all();
  return res.json({ success: true, users });
});

apiRouter.post('/admin/users', requireAdminAuth, requireOwnerRole, (req: AuthenticatedRequest, res: Response) => {
  const { username, password, role, displayName } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,32}$/.test(cleanUser)) {
    return res.status(400).json({ error: 'Username must be 3-32 lowercase alphanumeric/underscore characters.' });
  }
  if (!password || String(password).length < 12) {
    return res.status(400).json({ error: 'Password must be at least 12 characters.' });
  }
  const safeRole = role === 'owner' ? 'owner' : 'staff';
  const existing = db.prepare('SELECT username FROM admin_users WHERE username = ?').get(cleanUser);
  if (existing) return res.status(409).json({ error: 'Username already exists.' });

  const hash = bcrypt.hashSync(String(password), 12);
  db.prepare(`
    INSERT INTO admin_users (username, password_hash, role, display_name, is_active, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run(cleanUser, hash, safeRole, String(displayName || cleanUser).trim().slice(0, 80), new Date().toISOString());

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'STAFF_USER_CREATED',
    targetType: 'admin_user',
    targetId: cleanUser,
    ipAddress: getClientIp(req),
    details: { role: safeRole },
  });

  return res.status(201).json({ success: true, message: `Account ${cleanUser} created.` });
});

apiRouter.patch('/admin/users/:username', requireAdminAuth, requireOwnerRole, (req: AuthenticatedRequest, res: Response) => {
  const target = String(req.params.username);
  if (target === req.adminUser!.username && req.body?.isActive === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own active Owner account.' });
  }
  const user = db.prepare('SELECT username FROM admin_users WHERE username = ?').get(target);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (typeof req.body?.isActive === 'boolean') {
    db.prepare('UPDATE admin_users SET is_active = ? WHERE username = ?').run(req.body.isActive ? 1 : 0, target);
    if (!req.body.isActive) {
      db.prepare('DELETE FROM admin_sessions WHERE username = ?').run(target);
    }
  }
  if (req.body?.unlock) {
    db.prepare('UPDATE admin_users SET failed_attempts = 0, locked_until = 0 WHERE username = ?').run(target);
  }
  if (req.body?.resetTotp) {
    db.prepare("UPDATE admin_users SET totp_secret = NULL, totp_enabled = 0, recovery_codes_hash = '[]' WHERE username = ?").run(target);
  }
  if (req.body?.newPassword && String(req.body.newPassword).length >= 12) {
    const hash = bcrypt.hashSync(String(req.body.newPassword), 12);
    db.prepare('UPDATE admin_users SET password_hash = ? WHERE username = ?').run(hash, target);
    db.prepare('DELETE FROM admin_sessions WHERE username = ?').run(target);
  }

  logAuditEvent({
    actor: req.adminUser!.username,
    role: req.adminUser!.role,
    action: 'STAFF_USER_UPDATED',
    targetType: 'admin_user',
    targetId: target,
    ipAddress: getClientIp(req),
    details: {
      isActive: req.body?.isActive,
      unlock: Boolean(req.body?.unlock),
      resetTotp: Boolean(req.body?.resetTotp),
      passwordReset: Boolean(req.body?.newPassword),
    },
  });

  return res.json({ success: true, message: `Updated account ${target}.` });
});

apiRouter.get('/admin/audit-logs', requireAdminAuth, requireOwnerRole, (req: AuthenticatedRequest, res: Response) => {
  const limit = Math.min(200, Math.max(20, Number(req.query.limit || 80)));
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?').all(limit);
  return res.json({ success: true, logs });
});

apiRouter.get('/admin/export/orders.csv', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as any[];
  const escapeCsv = (val: any) => {
    const raw = String(val ?? '');
    // Neutralise spreadsheet formulas (CSV injection) before quoting.
    const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${guarded.replace(/"/g, '""')}"`;
  };
  const header = 'Order ID,Created At,Customer Name,Phone,Total Weight (g),Estimated INR,Payment Method,Payment Status,Order Status\n';
  const body = rows
    .map((r) =>
      [
        r.id,
        r.created_at,
        r.customer_name,
        r.customer_phone,
        r.total_weight_grams,
        r.total_estimated_amount,
        r.payment_method,
        r.payment_status,
        r.order_status,
      ]
        .map(escapeCsv)
        .join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="kundan-gold-orders.csv"');
  return res.send(header + body);
});

apiRouter.get('/admin/export/inventory.csv', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  const { gold24k, silver999 } = getEffectiveBullionRates();
  const rows = db.prepare('SELECT * FROM products ORDER BY metal ASC, category ASC').all() as any[];
  const escapeCsv = (val: any) => {
    const raw = String(val ?? '');
    // Neutralise spreadsheet formulas (CSV injection) before quoting.
    const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${guarded.replace(/"/g, '""')}"`;
  };
  const header = 'ID,SKU,Name,Metal,Category,Purity,Weight (g),Making %,Stock Qty,In Stock,Estimated Unit INR\n';
  const body = rows
    .map((r) => {
      const unitVal = computeProductValuation(
        r.metal,
        r.purity,
        Number(r.weight_in_grams || 0),
        Number(r.making_charge_percent ?? 12),
        gold24k,
        silver999
      );
      return [
        r.id,
        r.sku || r.id,
        r.name,
        r.metal,
        r.category,
        r.purity,
        r.weight_in_grams,
        r.making_charge_percent ?? 12,
        r.stock_qty ?? 1,
        r.is_in_stock ? 'Yes' : 'No',
        unitVal,
      ]
        .map(escapeCsv)
        .join(',');
    })
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="kundan-gold-inventory.csv"');
  return res.send(header + body);
});
