# Kundan Gold — Continuation Handoff

## Current State (What Is Already Built & Verified)

All core engineering work is implemented and verified at the TypeScript, build, API, security and local RAG levels, on **Node 26 LTS** with the production server precompiled to `server.js`. The storefront and the isolated admin ERP are live on Render's free plan.

- **TypeScript check**: `npm run lint` (`tsc --noEmit`) — **PASSED**
- **Dual Production Builds**: `npm run build:all` — **PASSED**
  - Storefront bundle: `dist/` (zero `/admin` code or routes)
  - Isolated Admin ERP bundle: `dist-admin/` (`admin.html`)
- **Precompiled server**: `npm run build:server` — **PASSED** (`server.js`, started with `node`)
- **Security & ERP Penetration Suite**: `npm run test:pentest` — **29/29 PASSED** against a running server
- **Live on Render**: `https://kundan-gold.onrender.com` (storefront + API) and `https://kundan-gold-admin.onrender.com` (private ERP), auto-deploying `main`

### What the 29 checks cover

- SQL injection neutralisation (query string, path parameter, login)
- Origin isolation: no `Origin`/`Sec-Fetch-Site` (**403**), `Sec-Fetch-Site: cross-site` (**403**), untrusted origin (**403**), public storefront origin (**403**)
- Legacy hardcoded `admin/kundan@2026` rejected (**401**); unauthenticated admin calls (**401**)
- Server-authoritative order pricing (metal + making % + 3% GST) computed only on the server for ERP records, ignoring client-supplied totals
- Order lookup requires the **exact** full phone (400 / 404 / 404 / 200) and is rate limited
- Zero-API local RAG `/api/chat` (`Xenova/all-MiniLM-L6-v2` + BM25) stays grounded
- Login returns an HttpOnly cookie + CSRF token and **never the raw session token**
- Admin PII responses carry `Cache-Control: no-store`; an arbitrary Bearer token is rejected
- CSRF guard: missing token **403**, wrong-length token **403** (not a 500 crash)
- Upload magic-byte rejection, `.json` KB upload rejection, same-origin-only product image paths
- CSV export neutralises spreadsheet formulas (`'=1+1`)
- Real SQLite ERP analytics; Owner vs Staff RBAC on audit logs
- Cancelling an order returns its reserved stock, and re-opening a cancelled order takes it back
- Rotating `X-Forwarded-For` does **not** reset the login limiter, and failed logins never hard-lock the owner
- Cross-site and urlencoded public writes are blocked (**403** / **415**)

The suite creates its own fixtures and deletes them (plus restores inventory) at the end, so a passing run leaves the local DB clean.

## Customer-Facing Behaviour As Shipped

These are deliberate user decisions; do not "restore" the older behaviour without being asked.

- **Approximate price on the catalogue**: each product card and the detail panel show `Approx ₹…` = live per-gram rate for that product's purity × weight (`src/lib/metalValue.ts`, one shared `/api/rates` fetch; 22K/18K pro-rated from 24K, silver 925 = 0.925 × 999). Labelled `metal value · making charges & GST extra`, rendered in Plus Jakarta Sans with `tabular-nums`. If rates are unavailable the card falls back to "Enquire for today's live showroom rate".
- **No making-charge percentage and no online advance**: the customer flow never quotes making charges or offers a UPI/advance payment. Order `paymentMethod` is `'showroom' | 'whatsapp'` only. The database `payment_method` CHECK still lists `upi_advance` and `payment_status` still has `advance_paid` so historical rows stay valid; the admin "Advance Paid" status remains.
- **Inquiry-only bag**: the reservation bag, checkout and success panel show no total ("Final Price — On inquiry") and no amount in the WhatsApp message. `computeProductValuation()` still computes metal + making + 3% GST server-side for ERP rows and owner alerts only.
- **Concierge policy**: fixed showroom facts (returns, old-gold exchange, repair, delivery, payment, appointments, hours/contact, making charges, other showroom, availability) come from the coded `POLICY_RULES` in `server/rag.ts`, which run before rate/KB retrieval so the assistant cannot improvise policy. Contact details come from `src/data/businessInfo.ts`.
- **Owner alerts**: `server/notify.ts` sends a Twilio WhatsApp (SMS fallback) message to `ADMIN_ALERT_PHONE` for every booking and reservation, listing the customer and each selected item with SKU, purity, weight and quantity. Best-effort and non-blocking; no-op without credentials.
- **Location map**: the Visit Us panel embeds Google Maps for `19.2548107, 73.1397835`; `server.ts` CSP allows only `https://www.google.com` and `https://maps.google.com` as frame sources.

## Running Locally (Production Mode)

**`SESSION_SECRET` is mandatory**: at least 32 characters. The server refuses to start in production mode without it, because it keys session-token hashing, TOTP-secret encryption and the audit HMAC chain.

```powershell
$env:NODE_ENV="production"; $env:APP_MODE="dual"
$env:SESSION_SECRET="<at least 32 random characters>"
node server.js          # precompiled bundle (run npm run build:server first)
# or: npx tsx server.ts for a dev build
```

- Storefront + API: `http://localhost:3000`
- Isolated Admin ERP: `http://localhost:3001` (loopback by default; set `BIND_HOST=0.0.0.0` to expose it)
- Initial admin credentials: `data/.initial-credentials.json` (generated on first boot; default usernames are randomised unless `ADMIN_OWNER_USERNAME`/`ADMIN_STAFF_USERNAME` are set)
- Development without `SESSION_SECRET` generates `data/.dev-session-secret` once; never commit `data/`
- Then run: `npm run test:pentest`
- Note: the response security headers (CSP, X-Frame-Options) are applied by `server.ts`. Vite's `dev` server does not send them, so a CSP-related regression can only be reproduced with the production server or the built `server.js`.

### Operational caveat

Rotating `SESSION_SECRET` makes existing encrypted TOTP secrets unreadable. After a rotation, affected accounts must re-enroll 2FA (and existing sessions are invalid anyway). Keep the secret stable per environment; Render's `generateValue` persists it for the life of the service.

## Deployment (Render, free plan)

`render.yaml` defines two native-Node services (`kundan-gold` and `kundan-gold-admin`), both building `server.js` and starting it with `node`. Both auto-deploy from `main` on the GitHub repo `jainridham518-svg/kundan-gold-jewellery`.

Required/important environment variables (already wired in the blueprint):

| Variable | Where | Purpose |
|---|---|---|
| `SESSION_SECRET` | storefront | 32+ chars; sessions, TOTP encryption, audit chain |
| `TRUST_PROXY_HOPS` | both | `1` so `req.ip` is the real client behind Render's proxy |
| `ADMIN_GATEWAY_SECRET` | admin (generated) → storefront (fromService) | shared header proving the call came through the admin proxy |
| `ADMIN_ORIGINS` | storefront | the admin service URL |
| `API_UPSTREAM_URL` | admin | the storefront/API service URL |
| `ADMIN_OWNER_PASSWORD` / `ADMIN_STAFF_PASSWORD` | storefront | `sync: false`, set in the Render dashboard |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` | storefront | Twilio API credentials for owner alerts (optional) |
| `TWILIO_WHATSAPP_FROM` | storefront | e.g. `whatsapp:+14155238886` (sandbox sender) |
| `TWILIO_SMS_FROM` | storefront | SMS fallback sender, used when WhatsApp is unset or fails |
| `ADMIN_ALERT_PHONE` | storefront | defaults to `+918097151843` |

Live: `https://kundan-gold.onrender.com` (storefront + API) and `https://kundan-gold-admin.onrender.com` (private ERP).

## UI pass — 9 December 2026

Commit base: `0e534d5` on `main`.

Added:

- `src/components/BrandLoader.tsx` + `src/brand/motion.css`: an inline-SVG gold-chain infinity loader with a travelling highlight, a small diamond clasp, `role="status"` labels, and a static state under `prefers-reduced-motion`.
- Rates widget: the generic spinning `RefreshCw` is replaced by the chain loader while refreshing. Initial load and a failed load now have distinct text, and a "How this estimate works" disclosure states the exact formula (per-gram rate for the selected purity × grams), with making charges and GST marked as extra.
- Concierge: chain loader with "Checking the showroom information…" and a 20-second abort, so the wait state always clears.
- Booking dialog: visit request wording (request ≠ confirmed appointment), chain loader on submit, 20-second abort, Escape to close, focus on open (open only, never on a parent re-render), focus returned to the trigger on close, and a clean state on reopen. The unused `BookVisitModal` hooks-after-early-return issue is fixed.
- Custom enquiry: chain loader on submit, 20-second abort, and truthful success copy (request recorded; the jeweller confirms feasibility and quote).
- Product images: four states — loading shimmer, loaded, missing photograph, and failed image. No nested interactive element inside the product-card button.
- Mobile action bar: `env(safe-area-inset-bottom)` padding.
- CSP: `frame-src https://www.openstreetmap.org` so the configured showroom map frame is allowed (it was blocked by `frame-src 'none'`). `frame-ancestors 'none'` is unchanged.

Removed: stale Gemini AI Studio text from `README.md`; the README now describes the real stack, scripts, security model, Render topology and the ephemeral-storage risk.

## Remaining Tasks

1. **Owner alert delivery, end to end**: add the four `TWILIO_*` variables in Render, send `join <code>` to the WhatsApp sandbox from the owner's phone once, then place one booking and one reservation on the live site and confirm the message lists the selected items. Until then alerts are coded and dry-run verified only — nothing has ever been delivered.
2. **Persistent storage (paid Render disk, ~$7/month)**: the free plan's SQLite is ephemeral — products, orders, rate overrides and audit history reset on every deploy or restart. Mount the disk at `/app/data`, set `DATA_DIR_PERSISTENT=true`, and optionally `REQUIRE_PERSISTENT_DATA=true` to make the server refuse to boot without it. Until then, reconcile orders against WhatsApp/store records. Seed policy text in `kb_documents` also reverts on reset (the coded `POLICY_RULES` are unaffected).
3. **Credential rotation + 2FA**: set fresh `ADMIN_OWNER_PASSWORD`/`ADMIN_STAFF_PASSWORD` in Render, sign in, enroll TOTP for the owner, and store the one-time recovery codes offline.
4. **Visual browser QA** on the live URL at ~390px: approximate-price block on the cards, the Google Map panel, the reservation bag (no totals, two options), no horizontal overflow, zero emojis, descriptive alt text; plus the admin flows (products, rates, KB, ERP analytics, 2FA enrollment).
5. **Legacy repo cleanup**: the previous repo `jainridham518-svg/Kundan-gold` still exists; the `gh` token lacks `delete_repo`, so deletion needs the GitHub web UI or a re-scoped token.
6. **Dependency upkeep**: `npm audit` is clean today; re-run it with each dependency bump (`npm run build:all && npm run build:server && npm run test:pentest`).
