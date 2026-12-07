---
name: kundan-gold-deploy
description: Visual QA, database cleanup, and multi-origin live deployment workflow for Kundan Gold (Storefront, Isolated Admin ERP, and Backend API).
---

# Kundan Gold Verification & Deployment Workflow

1. **Verify Clean Local Build & Pentest Suite**
   - Run `npm run lint` and `npm run build:all`.
   - Start dual servers in PowerShell:
     `$env:NODE_ENV="production"; $env:APP_MODE="dual"; npx tsx server.ts`
   - Run `npm run test:pentest` against `http://localhost:3000`.
   - Remove any `PenTest Buyer` rows from `data/kundan.db` after testing so ERP analytics reflect zero synthetic orders.

2. **Visual & Functional QA**
   - Check `http://localhost:3000`:
     - Verify SVG `BrandLogo` (`KUNDAN GOLD` / `कुंदन गोल्ड`), Hero, Live Rates (`GET /api/rates`), Catalogue, and Showroom Assistant (`POST /api/chat`).
     - Confirm zero emojis, zero `/admin` routes or links, and zero horizontal overflow on 390px mobile viewport.
   - Check `http://localhost:3001`:
     - Log in using `data/.initial-credentials.json`.
     - Verify `ERP Analytics`, `Inventory & Catalogue` (including image upload + alt text), `Orders`, `Daily Metal Rates`, `Knowledge Base & RAG`, and `Security & Staff` (TOTP 2FA QR).

3. **Live Hosting (3-Part Origin-Isolated Topology)**
   - Install chosen CLI (`npm i -g @railway/cli` or `flyctl` or `wrangler`) and have user authenticate interactively.
   - Deploy **Backend API** (`APP_MODE=api`) with a persistent volume mounted at `/app/data`, plus `SESSION_SECRET`, `STOREFRONT_ORIGINS`, `ADMIN_ORIGINS`, `ADMIN_OWNER_PASSWORD`, and `ADMIN_STAFF_PASSWORD`.
   - Deploy **Customer Storefront** (`dist/`) and **Isolated Admin ERP** (`dist-admin/` or `APP_MODE=admin` with `API_UPSTREAM_URL`) on two separate origins.
   - Verify live admin product/rate edit reflects immediately on the live storefront, and deliver the live URLs and generated Owner/Staff credentials.
