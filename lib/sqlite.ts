import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { initialSeedState } from "./seed";
import { RestroState, StaffMember } from "./types";

const DEFAULT_ADMIN_EMAIL = "hello@shofiullahahammad.com";
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || "119120";
const SESSION_SECRET = process.env.AUTH_SECRET || "hunter-cafe-sqlite-session-secret-v1";
export const SESSION_COOKIE_NAME = "hunter_pos_session";

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { uid: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
    };
    return parsed.uid ? { uid: parsed.uid } : null;
  } catch {
    return null;
  }
}

export function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH || process.env.SQLITE_DB_PATH;
  const bundledPath = path.join(process.cwd(), "data", "hunter-cafe.db");
  const preferredPath = configured
    ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured)
    : bundledPath;

  try {
    const dir = path.dirname(preferredPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return preferredPath;
  } catch {
    const tmpPath = path.join(os.tmpdir(), "hunter-cafe.db");
    if (!fs.existsSync(tmpPath) && fs.existsSync(bundledPath)) {
      try {
        fs.copyFileSync(bundledPath, tmpPath);
      } catch {
        // ignore copy error; fresh schema will initialize
      }
    }
    return tmpPath;
  }
}

let cachedDb: Database.Database | null = null;
let cachedPath: string | null = null;

function ensureSchema(db: Database.Database) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = DELETE;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id TEXT PRIMARY KEY,
      serial INTEGER NOT NULL,
      name TEXT NOT NULL,
      menu_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      kitchen_id TEXT NOT NULL,
      price REAL NOT NULL,
      food_type TEXT NOT NULL,
      in_stock INTEGER NOT NULL DEFAULT 1,
      online INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      invoice_no TEXT NOT NULL,
      order_type TEXT NOT NULL,
      source TEXT NOT NULL,
      table_name TEXT,
      customer_name TEXT NOT NULL,
      status TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL NOT NULL,
      vat_amount REAL NOT NULL,
      total REAL NOT NULL,
      paid_amount REAL NOT NULL,
      due_amount REAL NOT NULL,
      is_open_bill INTEGER NOT NULL DEFAULT 0,
      bill_printed_at TEXT,
      receipt_printed_at TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS raw_materials (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      group_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      stock_qty REAL NOT NULL,
      min_stock REAL NOT NULL,
      unit_cost REAL NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      direction TEXT NOT NULL,
      source TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      note TEXT
    );

    CREATE TABLE IF NOT EXISTS pos_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function sanitizeState(state: RestroState): RestroState {
  return {
    ...state,
    theme: "light",
    loggedIn: false,
    staff: state.staff.map((st) => ({
      id: st.id,
      name: st.name,
      email: st.email,
      phone: st.phone,
      role: st.role,
      active: st.active,
    })),
  };
}

function syncNormalizedTables(db: Database.Database, state: RestroState) {
  const now = new Date().toISOString();

  // Sync users without wiping existing password hashes
  const getExistingUser = db.prepare("SELECT password_hash FROM users WHERE id = ?");
  const upsertUser = db.prepare(`
    INSERT INTO users (id, name, email, phone, password_hash, role, active, created_at)
    VALUES (@id, @name, @email, @phone, @password_hash, @role, @active, @created_at)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      email = excluded.email,
      phone = excluded.phone,
      password_hash = excluded.password_hash,
      role = excluded.role,
      active = excluded.active
  `);

  const keepUserIds = new Set<string>();
  for (const st of state.staff) {
    keepUserIds.add(st.id);
    const existing = getExistingUser.get(st.id) as { password_hash: string } | undefined;
    const passwordHash = st.pin?.trim()
      ? hashPassword(st.pin.trim())
      : existing?.password_hash ??
        hashPassword(
          st.email.toLowerCase() === DEFAULT_ADMIN_EMAIL ? DEFAULT_ADMIN_PASSWORD : "119120"
        );
    upsertUser.run({
      id: st.id,
      name: st.name,
      email: st.email.trim().toLowerCase(),
      phone: st.phone ?? "",
      password_hash: passwordHash,
      role: st.role,
      active: st.active ? 1 : 0,
      created_at: now,
    });
  }
  const allUsers = db.prepare("SELECT id FROM users").all() as { id: string }[];
  const deleteUser = db.prepare("DELETE FROM users WHERE id = ?");
  for (const u of allUsers) {
    if (!keepUserIds.has(u.id)) deleteUser.run(u.id);
  }

  // Sync menu items
  db.prepare("DELETE FROM menu_items").run();
  const insertItem = db.prepare(`
    INSERT INTO menu_items (id, serial, name, menu_id, category_id, kitchen_id, price, food_type, in_stock, online)
    VALUES (@id, @serial, @name, @menu_id, @category_id, @kitchen_id, @price, @food_type, @in_stock, @online)
  `);
  for (const it of state.items) {
    insertItem.run({
      id: it.id,
      serial: it.serial,
      name: it.name,
      menu_id: it.menuId,
      category_id: it.categoryId,
      kitchen_id: it.kitchenId,
      price: it.price,
      food_type: it.foodType,
      in_stock: it.inStock ? 1 : 0,
      online: it.online ? 1 : 0,
    });
  }

  // Sync orders
  db.prepare("DELETE FROM orders").run();
  const insertOrder = db.prepare(`
    INSERT INTO orders (
      id, invoice_no, order_type, source, table_name, customer_name, status,
      subtotal, discount, vat_amount, total, paid_amount, due_amount,
      is_open_bill, bill_printed_at, receipt_printed_at, created_by, created_at
    ) VALUES (
      @id, @invoice_no, @order_type, @source, @table_name, @customer_name, @status,
      @subtotal, @discount, @vat_amount, @total, @paid_amount, @due_amount,
      @is_open_bill, @bill_printed_at, @receipt_printed_at, @created_by, @created_at
    )
  `);
  for (const o of state.orders) {
    insertOrder.run({
      id: o.id,
      invoice_no: o.invoiceNo,
      order_type: o.type,
      source: o.source,
      table_name: o.tableName ?? null,
      customer_name: o.customerName,
      status: o.status,
      subtotal: o.subtotal,
      discount: o.discount,
      vat_amount: o.vatAmount,
      total: o.total,
      paid_amount: o.paidAmount,
      due_amount: o.dueAmount,
      is_open_bill: o.isOpenBill ? 1 : 0,
      bill_printed_at: o.billPrintedAt ?? null,
      receipt_printed_at: o.receiptPrintedAt ?? null,
      created_by: o.createdBy,
      created_at: o.createdAt,
    });
  }

  // Sync raw materials
  db.prepare("DELETE FROM raw_materials").run();
  const insertMat = db.prepare(`
    INSERT INTO raw_materials (id, name, group_name, unit, stock_qty, min_stock, unit_cost, active)
    VALUES (@id, @name, @group_name, @unit, @stock_qty, @min_stock, @unit_cost, @active)
  `);
  for (const m of state.rawMaterials) {
    insertMat.run({
      id: m.id,
      name: m.name,
      group_name: m.group,
      unit: m.unit,
      stock_qty: m.stockQty,
      min_stock: m.minStock,
      unit_cost: m.unitCost,
      active: m.active ? 1 : 0,
    });
  }

  // Sync transactions
  db.prepare("DELETE FROM transactions").run();
  const insertTx = db.prepare(`
    INSERT INTO transactions (id, date, direction, source, amount, payment_method, note)
    VALUES (@id, @date, @direction, @source, @amount, @payment_method, @note)
  `);
  for (const tx of state.transactions) {
    insertTx.run({
      id: tx.id,
      date: tx.date,
      direction: tx.direction,
      source: tx.source,
      amount: tx.amount,
      payment_method: tx.paymentMethod,
      note: tx.note ?? null,
    });
  }

  // Persist sanitized snapshot
  const clean = sanitizeState(state);
  db.prepare(`
    INSERT INTO pos_state (id, state_json, updated_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      state_json = excluded.state_json,
      updated_at = excluded.updated_at
  `).run(JSON.stringify(clean), now);
}

function getDb(): Database.Database {
  const targetPath = resolveDbPath();
  if (cachedDb && cachedPath === targetPath) {
    return cachedDb;
  }
  const db = new Database(targetPath);
  ensureSchema(db);

  const row = db.prepare("SELECT state_json FROM pos_state WHERE id = 1").get() as
    | { state_json: string }
    | undefined;
  const userCount = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;

  if (!row || userCount === 0) {
    const seedWithPass: RestroState = {
      ...initialSeedState,
      staff: initialSeedState.staff.map((st) => ({
        ...st,
        pin: st.email.toLowerCase() === DEFAULT_ADMIN_EMAIL ? DEFAULT_ADMIN_PASSWORD : "119120",
      })),
    };
    const tx = db.transaction(() => {
      syncNormalizedTables(db, seedWithPass);
    });
    tx();
  }

  cachedDb = db;
  cachedPath = targetPath;
  return db;
}

export function getDbInfo() {
  const db = getDb();
  const usersCount = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  const itemsCount = (db.prepare("SELECT COUNT(*) as c FROM menu_items").get() as { c: number }).c;
  const ordersCount = (db.prepare("SELECT COUNT(*) as c FROM orders").get() as { c: number }).c;
  return {
    dbPath: cachedPath ?? resolveDbPath(),
    usersCount,
    itemsCount,
    ordersCount,
  };
}

export function getPosState(): RestroState {
  const db = getDb();
  const row = db.prepare("SELECT state_json FROM pos_state WHERE id = 1").get() as
    | { state_json: string }
    | undefined;
  if (!row) return sanitizeState(initialSeedState);
  try {
    const parsed = JSON.parse(row.state_json) as RestroState;
    return sanitizeState(parsed);
  } catch {
    return sanitizeState(initialSeedState);
  }
}

export function savePosState(state: RestroState): RestroState {
  const db = getDb();
  const tx = db.transaction(() => {
    syncNormalizedTables(db, state);
  });
  tx();
  return getPosState();
}

export function resetPosState(): RestroState {
  const db = getDb();
  const seedWithPass: RestroState = {
    ...initialSeedState,
    staff: initialSeedState.staff.map((st) => ({
      ...st,
      pin: st.email.toLowerCase() === DEFAULT_ADMIN_EMAIL ? DEFAULT_ADMIN_PASSWORD : "119120",
    })),
  };
  const tx = db.transaction(() => {
    syncNormalizedTables(db, seedWithPass);
  });
  tx();
  return getPosState();
}

export function verifyUserLogin(
  email: string,
  password: string
): { ok: true; user: StaffMember } | { ok: false; error: string } {
  const db = getDb();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  const row = db
    .prepare(
      "SELECT id, name, email, phone, password_hash, role, active FROM users WHERE lower(email) = ?"
    )
    .get(cleanEmail) as
    | {
        id: string;
        name: string;
        email: string;
        phone: string;
        password_hash: string;
        role: StaffMember["role"];
        active: number;
      }
    | undefined;

  if (!row) {
    return { ok: false, error: "Invalid email or password." };
  }
  if (!row.active) {
    return { ok: false, error: "This account is deactivated." };
  }
  if (!verifyPasswordHash(password, row.password_hash)) {
    return { ok: false, error: "Invalid email or password." };
  }

  return {
    ok: true,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      active: Boolean(row.active),
    },
  };
}

export function getUserById(userId: string): StaffMember | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, phone, role, active FROM users WHERE id = ? AND active = 1")
    .get(userId) as
    | {
        id: string;
        name: string;
        email: string;
        phone: string;
        role: StaffMember["role"];
        active: number;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    active: Boolean(row.active),
  };
}
