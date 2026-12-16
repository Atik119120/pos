# Hunter Cafe — Restaurant POS (SQLite Edition)

A complete full-stack Restaurant Point of Sale (POS), Kitchen Display / KOT, Table & QR Self-Order, Inventory & Procurement, Finance, and Thermal Receipt Printing system built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4**, and **SQLite (`better-sqlite3`)**.

---

## Default Login Credentials

The SQLite database comes pre-seeded with a single Admin account ready for presentations and deployment:

- **Email:** `hello@shofiullahahammad.com`
- **Password:** `119120`

> You can add additional staff members anytime under **Settings → Staff & Roles**.

---

## SQLite Database

- **Bundled Database File:** [`data/hunter-cafe.db`](./data/hunter-cafe.db)
- **Normalized Tables (`lib/sqlite.ts`):**
  - `users` — Staff login accounts with `scrypt` salted password hashes (`email`, `password_hash`, `role`, `active`)
  - `menu_items` — Restaurant catalog, categories, stations, pricing, and stock status
  - `orders` — POS & QR orders, due/open bills, bill/receipt print timestamps, and payment totals
  - `raw_materials` — Inventory stock balances, minimum reorder levels, and unit costs
  - `transactions` — Ledger inflows/outflows across Sales, Due Collections, Purchases, and Expenses
  - `pos_state` — Full transactional POS state snapshot synchronized atomically alongside normalized tables

You can inspect `data/hunter-cafe.db` directly with **DB Browser for SQLite**, **VS Code SQLite Viewer**, **DataGrip**, **DBeaver**, or `sqlite3`.

### Re-seed / Reset Database

```bash
npm run db:init
```

This recreates `data/hunter-cafe.db` cleanly with initial menu/demo data and the `hello@shofiullahahammad.com` Admin account.

---

## Local Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Customize environment variables
cp .env.example .env.local

# 3. Initialize or reset SQLite database (data/hunter-cafe.db is already included)
npm run db:init

# 4. Run development server
npm run dev
```

Or run the production build locally:

```bash
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `hello@shofiullahahammad.com` / `119120`.

---

## API Endpoints

- `GET /api/health` — SQLite connection status, database path, and row counts
- `POST /api/auth/login` — Email & password authentication with HMAC-SHA256 HTTP-only cookie
- `POST /api/auth/logout` — Clears session cookie
- `GET /api/auth/session` — Current authenticated staff session
- `GET /api/state` — Reads persisted POS state from SQLite
- `POST /api/state` — Persists POS state mutations (and merges public `/qr-menu` orders) to SQLite
- `POST /api/state/reset` — Resets SQLite data back to initial seeded state (authenticated)

---

## Deployment Notes

Because the POS uses embedded **SQLite** (`data/hunter-cafe.db` in single-file `DELETE` journal mode):

- **VPS / Railway / Render / Fly.io / Docker:** Works out-of-the-box with persistent disk (`DATABASE_PATH=/data/hunter-cafe.db`).
- **Ephemeral Serverless Environments:** Automatically falls back to copying `data/hunter-cafe.db` to `/tmp/hunter-cafe.db` when the deployment directory is read-only.
