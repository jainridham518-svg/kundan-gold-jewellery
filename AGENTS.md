# AGENTS.md — Kundan Gold Workspace Guide (Freebuff)

This repository is the full-stack **Kundan Gold** jewellery storefront, isolated Private Admin ERP Portal, and lifetime-free zero-API-call local RAG backend for **Kundan Gold** (Sai Gaurav C-1, Shop No-7, Near Sai Sagar Hotel, Sai Chowk, Kalyan West - 421301, Maharashtra).

Read `HANDOFF.md` and `PROGRESS.json` at the start of any continuation session for exact milestone status and remaining deployment/verification work.

## 1. Locked Architecture & User Decisions (Do Not Violate)

1. **No `/admin` on the Public Storefront**:
   - The public Customer Storefront (`index.html` -> `src/main.tsx` -> `src/App.tsx`, built to `dist/`) MUST NEVER contain `/admin` routes, `AdminPortal` code, or staff login links.
   - The Admin ERP Portal is a completely separate build (`admin.html` -> `src/admin-main.tsx` -> `src/admin/AdminApp.tsx`, built to `dist-admin/` via `vite.admin.config.ts`).
   - Locally (`APP_MODE=dual`), Storefront + API run on `http://localhost:3000` and Isolated Admin ERP runs on `http://localhost:3001`.
   - In production, deploy them as separate services/origins (`APP_MODE=storefront`/`api` vs `APP_MODE=admin`).

2. **Utmost Security on Admin ERP (`server/auth.ts`)**:
   - Origin allowlist (`enforceAdminOrigin`) rejects `/api/admin/*` when `Sec-Fetch-Site: cross-site`, when a present `Origin` is not allowlisted, and when a browser request carries neither `Origin` nor `Sec-Fetch-Site`. `enforceAdminGateway` additionally requires the `x-kg-admin-gateway` secret that only the Admin service injects, so the admin API stays unreachable from the public service even without an `Origin` header.
   - Owner + Staff RBAC (`role: 'owner' | 'staff'`). Only `owner` can delete products, change metal rates, delete KB docs, manage users, or read audit logs.
   - `HttpOnly` cookie (`kg_admin_sid`, session tokens stored only as SHA-256 hashes) + `X-CSRF-Token` double-submit required on every mutating admin endpoint (compared in constant time) + User-Agent session binding. `/api/admin/*` responses send `Cache-Control: no-store`.
   - Login protection is progressive delay (`150ms → 2s`) plus per-`(IP, username)` counters (`auth_rate_limits`, ceiling 50). There is deliberately **no hard account lockout**, so anonymous traffic cannot lock the owner out.
   - `getClientIp()` uses `req.ip` only. `X-Forwarded-For` is trusted solely through `TRUST_PROXY_HOPS` (set to `1` on Render); never read the header directly.
   - RFC 6238 TOTP 2FA (`otpauth` + locally generated `qrcode` SVG) + one-time recovery codes. TOTP secrets are stored AES-256-GCM encrypted with `SESSION_SECRET`, and enrolling/disabling 2FA re-asks for the current password. A password change revokes every other session.
   - Direct image uploads (`POST /api/admin/upload`) verify JPEG/PNG/WebP magic bytes **and re-encode through `sharp`** (EXIF stripped, polyglots destroyed) before saving to `data/uploads/`.
   - `audit_logs` rows are HMAC-chained (`prev_hash` → `row_hash`), so deleting or rewriting history breaks the chain.
   - CSV exports prefix cells beginning with `= + - @ TAB CR` with `'` to neutralise spreadsheet formulas.
   - Initial bootstrap credentials (never commit `data/`): generated on first boot into `data/.initial-credentials.json` unless overridden via env vars.

3. **Zero-API-Call Lifetime-Free Hybrid Local RAG (`server/rag.ts`)**:
   - Uses local quantized ONNX embeddings (`@huggingface/transformers`, `Xenova/all-MiniLM-L6-v2`, cached in `data/hf-cache/`) + BM25 lexical scoring with Indian-jewellery/Hinglish synonyms + live SQLite grounding (`products`, `rate_settings`, `Asia/Kolkata` store hours).
   - Zero external LLM or embedding API calls. Gracefully falls back to BM25 if ONNX memory is constrained.
   - Admin Portal (`src/admin/KnowledgeBaseView.tsx`) supports uploading `.pdf` (`pdf-parse` `PDFParse` class), `.txt`, `.md`, `.csv`, and typed FAQs, inspecting chunks, re-indexing, and testing in a sandbox.

4. **Uniform Brand Package (`src/brand/`) & Anti-AI-Slop Rules**:
   - **Palette**: Warm Ivory `#FAF8F4` (60% canvas), Alabaster `#FFFFFF`, Linen `#F3EFE6`, Obsidian Ink `#1C1917` (30% structure), Heritage Maroon `#7D1922` (sampled from actual Kalyan West storefront sign), Antique 22K Gold `#B5862A` (10% accents).
   - **Typography**: `Cormorant Garamond`, `Cinzel`, `Plus Jakarta Sans` (`tabular-nums`), `Noto Sans Devanagari` (`कुंदन गोल्ड`).
   - **Vector Logo**: Use `<BrandLogo />` / `<BrandMonogramSVG />` from `src/brand/BrandLogo.tsx` and `/favicon.svg`.
   - **Strict Visual Rules**: ZERO emojis anywhere in UI, ZERO decorative gradients (`bg-gradient-*`), ZERO gratuitous `hover:scale` / dark card overlays, descriptive `alt` text on every image.
   - **Storefront Pricing**: Keep product cards clean ("Enquire for today's live showroom rate" + WhatsApp/Bag); compute live ₹ totals (metal + making % + 3% GST) in Cart/Checkout and Admin ERP.
   - **Live Rates**: `TodayRatesWidget.tsx` always fetches `/api/rates` first so Admin manual rate overrides reflect immediately on the storefront.

5. **Real Core Commerce + Inventory ERP (No Dummy Numbers)**:
   - Every KPI, chart, inventory valuation, order status, and chatbot metric in `src/admin/ErpAnalyticsView.tsx` comes directly from live SQLite queries in `GET /api/admin/erp-analytics`. Do NOT re-add printable GST invoices or Customer CRM unless explicitly asked.

## 2. Key Commands (Windows PowerShell)

- Typecheck: `npm run lint`
- Build Storefront + Isolated Admin: `npm run build:all`
- Build the precompiled server used by Render/Docker: `npm run build:server`
- Run the production server locally (Storefront `:3000`, Admin `:3001`):
  ```powershell
  $env:NODE_ENV="production"; $env:APP_MODE="dual"
  $env:SESSION_SECRET="<at least 32 random characters>"
  node server.js   # or: npx tsx server.ts for a dev build
  ```
  **`SESSION_SECRET` is mandatory in production mode** (32+ chars). The server refuses to boot without it, because it keys session-token hashing, TOTP-secret encryption and the audit HMAC chain. In development an unset secret is generated once into `data/.dev-session-secret`.
- Run the 29-check security & ERP suite (against running `:3000`): `npm run test:pentest`
- Node 26 LTS is required (`engines` is `>=26.0.0`; `.nvmrc`/`.node-version` pin it).

## 3. Directory Map

- `server.ts` — Express dual/modular server (`dual` | `api` | `storefront` | `admin`)
- `server/db.ts` — SQLite schema, migrations, credentials bootstrap, `logAuditEvent`
- `server/auth.ts` — Origin isolation, HttpOnly + CSRF sessions, TOTP 2FA, RBAC, persistent rate limits
- `server/rag.ts` — Local MiniLM + BM25 hybrid RAG, PDF/text chunker, live DB grounding
- `server/api.ts` — Public + hardened `/api/admin/*` endpoints, magic-byte upload, CSV exports
- `src/brand/` — `tokens.css`, `BrandLogo.tsx`, `index.ts`
- `src/components/` — Storefront UI + `ConciergeChatWidget.tsx`
- `src/admin/` — Isolated Admin ERP (`AdminApp.tsx`, `ErpAnalyticsView.tsx`, `ProductManagerView.tsx`, `KnowledgeBaseView.tsx`, `SecurityView.tsx`)
- `tests/pentest.ts` — 29-check OWASP, origin-bypass, rate-limit, token-exposure, CSRF, CSV-injection, upload, RAG, and ERP verification suite (it creates fixtures and cleans them up itself)
