import express from 'express';
import cookieParser from 'cookie-parser';
import { initDatabase, db, UPLOADS_DIR, checkPersistenceConfig } from './server/db.ts';
import { seedProductsIfEmpty } from './server/seed.ts';
import { seedDefaultKnowledgeBaseIfEmpty } from './server/rag.ts';
import { apiRouter } from './server/api.ts';
import {
  assertRuntimeSecrets,
  getAllowedAdminOrigins,
  getAllowedStorefrontOrigins,
} from './server/auth.ts';

initDatabase();
seedProductsIfEmpty();
seedDefaultKnowledgeBaseIfEmpty().catch((e) => console.error('[RAG Seed]', e));

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data:",
  "media-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // The showroom location panel embeds Google Maps; OpenStreetMap is also permitted.
  "frame-src https://www.google.com https://maps.google.com https://www.openstreetmap.org",
  "worker-src 'self'",
  "manifest-src 'self'",
].join('; ');

/**
 * Headers for the admin -> API hop. The inbound gateway header is always
 * stripped, then re-added from server-side config, so a client cannot forge it.
 */
function buildAdminProxyHeaders(req: express.Request, originOverride?: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    const key = k.toLowerCase();
    if (typeof v === 'string' && key !== 'host' && key !== 'x-kg-admin-gateway') {
      headers[key] = v;
    }
  }
  if (originOverride) headers.origin = originOverride;
  const gatewaySecret = (process.env.ADMIN_GATEWAY_SECRET || '').trim();
  if (gatewaySecret) headers['x-kg-admin-gateway'] = gatewaySecret;
  return headers;
}

function applySecurityHeaders(res: express.Response) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

export async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const ADMIN_PORT = process.env.ADMIN_PORT ? parseInt(process.env.ADMIN_PORT, 10) : 3001;
  const APP_MODE = (process.env.APP_MODE || 'dual').toLowerCase(); // 'dual' | 'api' | 'storefront' | 'admin'
  const isProduction = process.env.NODE_ENV === 'production';
  // The public listener must be reachable by the host proxy; the admin listener
  // stays on loopback unless a host explicitly needs otherwise.
  const PUBLIC_BIND_HOST = process.env.BIND_HOST || '0.0.0.0';
  const ADMIN_BIND_HOST = process.env.BIND_HOST || (APP_MODE === 'admin' ? '0.0.0.0' : '127.0.0.1');

  // Refuse to boot in production without a strong session secret, and tell the
  // operator when SQLite is living on an ephemeral filesystem.
  if (APP_MODE !== 'admin') {
    assertRuntimeSecrets();
    checkPersistenceConfig();
  }

  app.disable('x-powered-by');
  // Trust exactly the configured number of proxy hops. Without this, req.ip is
  // the proxy address; with a larger value an attacker-supplied X-Forwarded-For
  // would be believed. TRUST_PROXY_HOPS=1 on Render/native deployments.
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
  if (Number.isFinite(trustProxyHops) && trustProxyHops > 0) {
    app.set('trust proxy', trustProxyHops);
  }
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Strict Origin-Segmented CORS & Security Headers
  app.use((req, res, next) => {
    applySecurityHeaders(res);

    const origin = req.headers.origin;
    const isAdminRoute = req.path.startsWith('/api/admin');
    const allowedAdminOrigins = getAllowedAdminOrigins();
    const allowedStorefrontOrigins = getAllowedStorefrontOrigins();

    if (origin) {
      if (isAdminRoute) {
        if (allowedAdminOrigins.includes(origin)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
        }
      } else {
        const allowedPublic = [...allowedStorefrontOrigins, ...allowedAdminOrigins];
        if (allowedPublic.includes(origin) || process.env.ALLOW_PUBLIC_CORS === 'true') {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
        }
      }
      res.setHeader('Vary', 'Origin');
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Serve uploaded product media securely (never execute scripts)
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cache-Control', 'public, max-age=604800');
      },
    })
  );

  // Mount API Router (for api, dual, or storefront+api modes)
  if (APP_MODE !== 'admin') {
    app.use('/api', apiRouter);


    // Live Rates Endpoint (Respects Admin Manual Override in SQLite)
    let cachedRates: any = null;
    let lastFetchTime = 0;
    const CACHE_TTL = 2 * 60 * 1000;

    app.get('/api/rates', async (_req, res) => {
      const rateSettings = db.prepare('SELECT * FROM rate_settings WHERE id = ?').get('global') as any;

      if (rateSettings && rateSettings.use_live_api === 0) {
        const gBuy = Number(rateSettings.gold_24k_buy);
        const gSell = Number(rateSettings.gold_24k_sell);
        const sBuy = Number(rateSettings.silver_fine999_buy);
        const sSell = Number(rateSettings.silver_fine999_sell);

        return res.json({
          success: true,
          ratesAvailable: true,
          source: 'Kundan Gold Showroom Daily Rate',
          timestamp: Date.now(),
          lastUpdatedIST:
            new Date(rateSettings.last_updated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
          rates: {
            gold: {
              k24: { buyPerGram: gBuy, sellPerGram: gSell },
              k22: { buyPerGram: Number(((gBuy * 22) / 24).toFixed(2)), sellPerGram: Number(((gSell * 22) / 24).toFixed(2)) },
              k18: { buyPerGram: Number(((gBuy * 18) / 24).toFixed(2)), sellPerGram: Number(((gSell * 18) / 24).toFixed(2)) },
            },
            silver: {
              fine999: { buyPerGram: sBuy, sellPerGram: sSell },
              sterling925: { buyPerGram: Number((sBuy * 0.925).toFixed(2)), sellPerGram: Number((sSell * 0.925).toFixed(2)) },
            },
          },
        });
      }

      const now = Date.now();
      if (cachedRates && now - lastFetchTime < CACHE_TTL) {
        return res.json({ success: true, ratesAvailable: true, cached: true, ...cachedRates });
      }

      try {
        const response = await fetch('https://api.oropocket.com/public/prices', {
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`OroPocket API status: ${response.status}`);
        const json = await response.json();
        if (!json?.data?.gold || !json?.data?.silver) throw new Error('Invalid OroPocket response');

        const { gold, silver, timestamp } = json.data;
        const markup = (rateSettings?.markup_percent || 0) / 100;
        const goldBuy = Math.round(Number(gold.buy) * (1 + markup));
        const goldSell = Math.round(Number(gold.sell) * (1 + markup));
        const silverBuy = Number((Number(silver.buy) * (1 + markup)).toFixed(2));
        const silverSell = Number((Number(silver.sell) * (1 + markup)).toFixed(2));

        // Keep rate_settings fallback snapshot synced when live API succeeds
        db.prepare(`
          UPDATE rate_settings SET gold_24k_buy = ?, gold_24k_sell = ?, silver_fine999_buy = ?, silver_fine999_sell = ?
          WHERE id = 'global' AND use_live_api = 1
        `).run(goldBuy, goldSell, silverBuy, silverSell);

        const istFormattedTime =
          new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          }).format(new Date(timestamp)) + ' IST';

        cachedRates = {
          ratesAvailable: true,
          source: 'Live Bullion Market (OroPocket API)',
          timestamp,
          lastUpdatedIST: istFormattedTime,
          currency: 'INR',
          unit: 'gram',
          rates: {
            gold: {
              k24: { buyPerGram: goldBuy, sellPerGram: goldSell },
              k22: { buyPerGram: Number(((goldBuy * 22) / 24).toFixed(2)), sellPerGram: Number(((goldSell * 22) / 24).toFixed(2)) },
              k18: { buyPerGram: Number(((goldBuy * 18) / 24).toFixed(2)), sellPerGram: Number(((goldSell * 18) / 24).toFixed(2)) },
            },
            silver: {
              fine999: { buyPerGram: silverBuy, sellPerGram: silverSell },
              sterling925: { buyPerGram: Number((silverBuy * 0.925).toFixed(2)), sellPerGram: Number((silverSell * 0.925).toFixed(2)) },
            },
          },
        };
        lastFetchTime = now;
        return res.json({ success: true, ...cachedRates });
      } catch {
        const gBuy = Number(rateSettings?.gold_24k_buy || 8650);
        const gSell = Number(rateSettings?.gold_24k_sell || 8450);
        const sBuy = Number(rateSettings?.silver_fine999_buy || 98.5);
        const sSell = Number(rateSettings?.silver_fine999_sell || 96.5);

        return res.json({
          success: true,
          ratesAvailable: true,
          fallback: true,
          source: 'Kundan Gold Showroom Reference Rate (Market Offline)',
          lastUpdatedIST: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
          rates: {
            gold: {
              k24: { buyPerGram: gBuy, sellPerGram: gSell },
              k22: { buyPerGram: Number(((gBuy * 22) / 24).toFixed(2)), sellPerGram: Number(((gSell * 22) / 24).toFixed(2)) },
              k18: { buyPerGram: Number(((gBuy * 18) / 24).toFixed(2)), sellPerGram: Number(((gSell * 18) / 24).toFixed(2)) },
            },
            silver: {
              fine999: { buyPerGram: sBuy, sellPerGram: sSell },
              sterling925: { buyPerGram: Number((sBuy * 0.925).toFixed(2)), sellPerGram: Number((sSell * 0.925).toFixed(2)) },
            },
          },
        });
      }
    });
  }

  // Public Storefront Static / Vite Middleware (Zero Admin Code!)
  if (APP_MODE === 'dual' || APP_MODE === 'storefront') {
    app.use(express.static('public'));
    if (!isProduction) {
      // Dynamic import: Vite (and its native bundler bindings) must never load in production.
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        configFile: './vite.config.ts',
        server: { middlewareMode: true, hmr: { port: 24678 } },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      app.use(express.static('dist'));
      app.get('/*splat', (req, res) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
          return res.status(404).json({ error: 'Not found' });
        }
        return res.sendFile('dist/index.html', { root: '.' });
      });
    }
  } else if (APP_MODE === 'api') {
    app.get('/', (_req, res) => {
      res.json({ service: 'Kundan Gold API', status: 'running' });
    });
  }

  // Isolated Admin ERP App Server (Separate Port/Origin — Zero /admin on Storefront!)
  async function startIsolatedAdminApp(listenPort: number) {
    const adminApp = express();
    adminApp.disable('x-powered-by');
    adminApp.use((_req, res, next) => {
      applySecurityHeaders(res);
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      next();
    });

    // Proxy /api and /uploads to the primary API server in dual dev/prod mode so Admin cookies stay same-site or cleanly proxied
    if (!isProduction) {
      const { createServer: createViteServer } = await import('vite');
      const adminVite = await createViteServer({
        configFile: './vite.admin.config.ts',
        server: {
          middlewareMode: true,
          hmr: { port: 24679 },
          proxy: {
            '/api': `http://localhost:${PORT}`,
            '/uploads': `http://localhost:${PORT}`,
          },
        },
        appType: 'custom',
      });
      // Manual proxy for /api and /uploads on isolated Express host
      adminApp.use(['/api', '/uploads'], async (req, res) => {
        const targetUrl = `http://127.0.0.1:${PORT}${req.originalUrl}`;
        const headers = buildAdminProxyHeaders(req, `http://localhost:${listenPort}`);
        const bodyChunks: Buffer[] = [];
        req.on('data', (c) => bodyChunks.push(c));
        req.on('end', async () => {
          const body = bodyChunks.length > 0 ? Buffer.concat(bodyChunks) : undefined;
          const upstream = await fetch(targetUrl, {
            method: req.method,
            headers,
            body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
          });
          res.status(upstream.status);
          upstream.headers.forEach((val, key) => {
            if (key.toLowerCase() !== 'transfer-encoding') res.setHeader(key, val);
          });
          const ab = await upstream.arrayBuffer();
          res.send(Buffer.from(ab));
        });
      });
      adminApp.use(adminVite.middlewares);
      adminApp.use(async (req, res, next) => {
        try {
          const fs = await import('fs');
          let template = fs.readFileSync('admin.html', 'utf-8');
          template = await adminVite.transformIndexHtml(req.originalUrl, template);
          res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
        } catch (e) {
          next(e);
        }
      });
    } else {
      // Production isolated Admin static host (optionally proxies /api when API_UPSTREAM_URL is set)
      const rawUpstream = process.env.API_UPSTREAM_URL || (APP_MODE === 'dual' ? `http://127.0.0.1:${PORT}` : '');
      // Hosts may inject a bare hostname; always proxy over an explicit scheme.
      const upstreamApi = rawUpstream
        ? (/^https?:\/\//i.test(rawUpstream) ? rawUpstream : `https://${rawUpstream}`).replace(/\/$/, '')
        : '';
      if (upstreamApi) {
        adminApp.use(['/api', '/uploads'], (req, res) => {
          const targetUrl = `${upstreamApi}${req.originalUrl}`;
          const headers = buildAdminProxyHeaders(req);
          const bodyChunks: Buffer[] = [];
          req.on('data', (c) => bodyChunks.push(c));
          req.on('end', async () => {
            const body = bodyChunks.length > 0 ? Buffer.concat(bodyChunks) : undefined;
            const upstream = await fetch(targetUrl, {
              method: req.method,
              headers,
              body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
            });
            res.status(upstream.status);
            upstream.headers.forEach((val, key) => {
              if (key.toLowerCase() !== 'transfer-encoding') res.setHeader(key, val);
            });
            const ab = await upstream.arrayBuffer();
            res.send(Buffer.from(ab));
          });
        });
      }
      adminApp.use(express.static('dist-admin', { index: 'admin.html' }));
      adminApp.get('/*splat', (_req, res) => {
        res.sendFile('dist-admin/admin.html', { root: '.' });
      });
    }

    return adminApp.listen(listenPort, ADMIN_BIND_HOST, () => {
      console.log(`[Kundan Gold Admin ERP] Isolated Admin Portal running on http://localhost:${listenPort}`);
    });
  }

  if (APP_MODE === 'admin') {
    const adminServer = await startIsolatedAdminApp(PORT);
    return { app, server: adminServer };
  }

  const server = app.listen(PORT, PUBLIC_BIND_HOST, () => {
    console.log(`[Kundan Gold] ${APP_MODE.toUpperCase()} Server running on http://localhost:${PORT}`);
  });

  let adminServer: any = null;
  if (APP_MODE === 'dual') {
    adminServer = await startIsolatedAdminApp(ADMIN_PORT);
  }

  return { app, server, adminServer };
}

if (process.argv[1]?.includes('server.ts') || process.argv[1]?.includes('server.js')) {
  startServer();
}
