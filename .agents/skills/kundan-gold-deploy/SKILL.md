---
name: kundan-gold-deploy
description: Visual QA, database cleanup, and two-service Render deployment workflow for Kundan Gold (Storefront+API and Isolated Admin ERP).
---

# Kundan Gold Verification & Deployment Workflow

1. **Verify Clean Local Build & Pentest Suite**
   - Run `npm run lint`, `npm run build:all`, and `npm run build:server`.
   - Start dual servers in PowerShell:
     `$env:NODE_ENV="production"; $env:APP_MODE="dual"; $env:SESSION_SECRET="<32+ random chars>"; node server.js`
   - Run `npm run test:pentest` against `http://localhost:3000`.
   - The pentest suite cleans up its own fixtures; verify `data/kundan.db` has no leftover synthetic orders.

2. **Visual & Functional QA**
   - Check `http://localhost:3000` at desktop (`1440x900`), tablet (`1024x768`, `768x1024`), and mobile (`390x844`, `360x800`):
     - Verify SVG `BrandLogo` (`KUNDAN GOLD` / `कुंदन गोल्ड`), Hero, Live Rates (`GET /api/rates`), `BrandLoader` gold-chain infinity states, Catalogue, and Showroom Assistant (`POST /api/chat`).
     - Confirm zero emojis, zero `/admin` routes or links, and zero horizontal overflow on mobile viewports.
   - Check `http://localhost:3001`:
     - Log in using `data/.initial-credentials.json`.
     - Verify `ERP Analytics`, `Inventory & Catalogue` (including image upload + alt text), `Orders`, `Daily Metal Rates`, `Knowledge Base & RAG`, and `Security & Staff` (TOTP 2FA QR).

3. **Live Hosting (Two-Service Render Blueprint — `render.yaml`)**
   - `render.yaml` defines two native Node services:
     - `kundan-gold` (`APP_MODE=storefront`): Public storefront + `/api` + SQLite DB & uploads.
     - `kundan-gold-admin` (`APP_MODE=admin`): Isolated Admin ERP origin proxying `/api` and `/uploads` via `API_UPSTREAM_URL` and `ADMIN_GATEWAY_SECRET`.
   - Set `ADMIN_OWNER_PASSWORD` and `ADMIN_STAFF_PASSWORD` in Render's environment dashboard (never in Git).
   - **Data Durability**: Render's free plan uses an ephemeral filesystem. For production order durability, upgrade `kundan-gold` to a paid instance with a persistent disk mounted at `/app/data` and set `DATA_DIR_PERSISTENT=true`.
   - After deploy, verify `https://kundan-gold.onrender.com/api/health`, `/api/rates`, `/api/products`, and `https://kundan-gold-admin.onrender.com` login + cross-origin isolation.
