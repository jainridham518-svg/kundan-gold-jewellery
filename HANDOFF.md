# Kundan Gold — Continuation Handoff for Freebuff

## Current State (What Is Already Built & Verified)

All core engineering work is implemented and verified at the TypeScript, build, API, security, and local RAG levels:

- **TypeScript check**: `npm run lint` (`tsc --noEmit`) — **PASSED**
- **Dual Production Builds**: `npm run build:all` — **PASSED**
  - Storefront bundle: `dist/` (zero `/admin` code or routes)
  - Isolated Admin ERP bundle: `dist-admin/` (`admin.html`)
- **Security & ERP Penetration Suite**: `npm run test:pentest` — **14/14 PASSED** against running `server.ts`:
  - SQL Injection neutralization (query, path, login)
  - Origin isolation (Storefront origin `http://localhost:3000` blocked from `/api/admin/*` with `403`)
  - Legacy hardcoded `admin/kundan@2026` rejected (`401`)
  - Server-side authoritative order pricing (metal + making % + 3% GST)
  - BOLA order lookup verification (`400` / `403` / `200`)
  - Zero-API local RAG `/api/chat` (`Xenova/all-MiniLM-L6-v2` + BM25)
  - HttpOnly session cookie + `X-CSRF-Token` double-submit guard
  - Magic-byte product image upload validation (blocks disguised HTML/JS payloads)
  - Real SQLite ERP analytics (`GET /api/admin/erp-analytics`)
  - Owner vs Staff RBAC enforcement (`403` when Staff hits Owner-only endpoints)

## Remaining Tasks (Milestones 6 & 7)

1. **Clean Pentest Artifacts in Local DB (Before Prod Seed)**:
   - `tests/pentest.ts` created test orders under `customer_name = 'PenTest Buyer'` in `data/kundan.db` during verification. Delete test rows before deploying or start with a fresh `data/kundan.db` on the production persistent volume so ERP Analytics has zero dummy/test orders.

2. **Visual Browser Inspection (Stopped by Antigravity Quota 429)**:
   - Start dual servers locally:
     ```powershell
     $env:NODE_ENV="production"; $env:APP_MODE="dual"; npx tsx server.ts
     ```
   - Inspect `http://localhost:3000` (Storefront + Showroom Assistant chatbot + mobile responsiveness ~390px) and `http://localhost:3001` (Isolated Admin ERP Vault — initial credentials are stored locally in `data/.initial-credentials.json`).
   - Confirm zero emojis, clean Warm Ivory / Maroon / Gold contrast, descriptive alt text, and working product/KB/analytics flows.

3. **Live Cloud Hosting & Credentials Handoff**:
   - The user requested installing a hosting CLI (e.g. `railway`, `flyctl`, or `cloudflare` / `wrangler`) interactively and deploying:
     1. **Backend API + Persistent Volume** (`/app/data` for `kundan.db`, `uploads/`, and `hf-cache/`). Note RAM: local ONNX `all-MiniLM-L6-v2` uses ~250–350MB RAM; ensure the host plan has >=512MB–1GB RAM, or confirm BM25 fallback works cleanly on 512MB containers.
     2. **Customer Storefront** (public URL, `APP_MODE=storefront` or static `dist/` with `VITE_API_BASE_URL` pointing to Backend API, `STOREFRONT_ORIGINS` set on API).
     3. **Isolated Private Admin ERP Portal** (separate private URL/origin, `APP_MODE=admin` with `API_UPSTREAM_URL` or `dist-admin/` with `VITE_API_BASE_URL`, `ADMIN_ORIGINS` strictly set to this origin only!).
   - Generate fresh production `SESSION_SECRET`, `ADMIN_OWNER_PASSWORD`, and `ADMIN_STAFF_PASSWORD`, verify live login + TOTP 2FA enrollment + live product edit reflecting on storefront, and present the live URLs and credentials to the user.
