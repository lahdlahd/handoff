import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

// One SQLite file for the whole app. Amounts are stored in naira (integers);
// they are converted to the Fiber unit only when talking to a node.

const SCHEMA = `
CREATE TABLE IF NOT EXISTS vendors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  logo_url TEXT,
  pickup_address TEXT,
  default_delivery_fee INTEGER NOT NULL DEFAULT 2000,
  rider_fee INTEGER NOT NULL DEFAULT 1500,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS riders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  name TEXT,
  phone TEXT,
  invite_code TEXT NOT NULL UNIQUE,
  node_pubkey TEXT,
  joined_at INTEGER,
  removed_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('vendor','rider')),
  subject_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,         -- order number shown to people (#1001…)
  public_id TEXT NOT NULL UNIQUE,               -- used in buyer links
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  item_name TEXT NOT NULL,
  item_photo TEXT,
  price INTEGER NOT NULL,
  delivery_fee INTEGER NOT NULL,
  buyer_name TEXT NOT NULL,
  buyer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL,
  -- delivery fee (normal invoice)
  fee_invoice TEXT,
  fee_payment_hash TEXT,
  fee_paid_at INTEGER,
  fee_refunded_at INTEGER,
  -- item price (hold invoice from the buyer's hash)
  payment_hash TEXT UNIQUE,
  hold_invoice TEXT,
  invoice_expires_at INTEGER,                  -- time the buyer has to pay; refunds nothing
  locked_at INTEGER,
  vendor_lock_expires_at INTEGER,              -- vendor end of the lock (final_expiry_delta)
  lock_expires_at INTEGER,                     -- when the buyer's money returns (shown to people)
  lock_expiry_source TEXT,                     -- 'node' | 'measured' | 'estimate'
  delivery_deadline_at INTEGER,                -- not paid by then → cancelled, buyer refunded in seconds
  rider_id INTEGER REFERENCES riders(id),
  out_at INTEGER,
  scanned_at INTEGER,
  paid_at INTEGER,
  refund_requested_at INTEGER,
  refunded_at INTEGER,
  cancelled_at INTEGER,
  cancel_reason TEXT,
  -- settle queue: the code is only kept after it was shown at the door, until the vendor is paid
  pending_release_code TEXT,
  settle_attempts INTEGER NOT NULL DEFAULT 0,
  settle_last_error TEXT,
  rider_paid_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_vendor ON orders(vendor_id, created_at);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  type TEXT NOT NULL,
  detail TEXT,
  actor TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS events_order ON events(order_id, at);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  order_id INTEGER REFERENCES orders(id),
  rider_id INTEGER REFERENCES riders(id),
  type TEXT NOT NULL CHECK (type IN ('delivery_fee','item','rider_payout','fee_refund','item_refund')),
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,             -- 'locked' | 'paid' | 'pending' | 'refunded' | 'failed' | 'owed'
  payment_hash TEXT,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK (kind IN ('wrong_item','damaged','not_delivered','other')),
  message TEXT,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  order_id INTEGER REFERENCES orders(id),
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  read_at INTEGER,
  at INTEGER NOT NULL
);

-- Used only when FIBER_MODE=mock: a stand-in for the vendor node's invoices.
CREATE TABLE IF NOT EXISTS mock_invoices (
  payment_hash TEXT PRIMARY KEY,
  invoice TEXT NOT NULL,
  amount TEXT NOT NULL,
  is_hold INTEGER NOT NULL,
  preimage TEXT,
  status TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  final_expiry_delta INTEGER NOT NULL,
  received_at INTEGER,
  created_at INTEGER NOT NULL
);
`;

type G = typeof globalThis & { __handoffDb?: Database.Database };

export function db(): Database.Database {
  const g = globalThis as G;
  if (!g.__handoffDb) {
    const file = config.dbPath;
    if (file !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    const d = new Database(file);
    d.pragma("journal_mode = WAL");
    d.pragma("foreign_keys = ON");
    d.exec(SCHEMA);
    // Columns added after the first schema.
    const cols = (d.prepare("PRAGMA table_info(orders)").all() as { name: string }[]).map((c) => c.name);
    if (!cols.includes("delivery_deadline_at")) d.exec("ALTER TABLE orders ADD COLUMN delivery_deadline_at INTEGER");
    // Order numbers start at #1001.
    const seq = d.prepare("SELECT seq FROM sqlite_sequence WHERE name='orders'").get();
    if (!seq) d.prepare("INSERT INTO sqlite_sequence(name, seq) VALUES ('orders', 1000)").run();
    g.__handoffDb = d;
  }
  return g.__handoffDb;
}

export const now = () => Date.now();
