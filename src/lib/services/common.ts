import { db, now } from "../db";

export type OrderStatus =
  | "awaiting_payment" // created; delivery fee and/or lock not done yet
  | "locked" // item price locked on the vendor's node
  | "out_for_delivery"
  | "settling" // code accepted at the door; vendor node settling (retries if offline)
  | "paid"
  | "refunding" // vendor cancelled after lock; money returns at lock expiry
  | "refunded"
  | "expired"
  | "cancelled";

export interface OrderRow {
  id: number;
  public_id: string;
  vendor_id: number;
  item_name: string;
  item_photo: string | null;
  price: number;
  delivery_fee: number;
  buyer_name: string;
  buyer_phone: string;
  delivery_address: string;
  note: string | null;
  status: OrderStatus;
  fee_invoice: string | null;
  fee_payment_hash: string | null;
  fee_paid_at: number | null;
  fee_refunded_at: number | null;
  payment_hash: string | null;
  hold_invoice: string | null;
  invoice_expires_at: number | null;
  locked_at: number | null;
  vendor_lock_expires_at: number | null;
  lock_expires_at: number | null;
  lock_expiry_source: "node" | "measured" | "estimate" | null;
  delivery_deadline_at: number | null;
  rider_id: number | null;
  out_at: number | null;
  scanned_at: number | null;
  paid_at: number | null;
  refund_requested_at: number | null;
  refunded_at: number | null;
  cancelled_at: number | null;
  cancel_reason: string | null;
  pending_release_code: string | null;
  settle_attempts: number;
  settle_last_error: string | null;
  rider_paid_at: number | null;
  created_at: number;
}

export interface VendorRow {
  id: number;
  name: string;
  phone: string;
  password_hash: string;
  logo_url: string | null;
  pickup_address: string | null;
  default_delivery_fee: number;
  rider_fee: number;
  is_demo: number;
  created_at: number;
}

export interface RiderRow {
  id: number;
  vendor_id: number;
  name: string | null;
  phone: string | null;
  invite_code: string;
  node_pubkey: string | null;
  joined_at: number | null;
  removed_at: number | null;
  created_at: number;
}

export class AppError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

export function getOrder(id: number): OrderRow {
  const o = db().prepare("SELECT * FROM orders WHERE id = ?").get(id) as OrderRow | undefined;
  if (!o) throw new AppError("Order not found", 404);
  return o;
}

export function getOrderByPublicId(publicId: string): OrderRow {
  const o = db().prepare("SELECT * FROM orders WHERE public_id = ?").get(publicId) as OrderRow | undefined;
  if (!o) throw new AppError("Order not found", 404);
  return o;
}

export function getVendor(id: number): VendorRow {
  const v = db().prepare("SELECT * FROM vendors WHERE id = ?").get(id) as VendorRow | undefined;
  if (!v) throw new AppError("Vendor not found", 404);
  return v;
}

export function updateOrder(id: number, fields: Partial<OrderRow>) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const sql = `UPDATE orders SET ${keys.map((k) => `${k} = @${k}`).join(", ")} WHERE id = @id`;
  db().prepare(sql).run({ ...fields, id });
}

export function logEvent(orderId: number, type: string, detail?: string, actor = "system") {
  db().prepare("INSERT INTO events (order_id, type, detail, actor, at) VALUES (?, ?, ?, ?, ?)").run(orderId, type, detail ?? null, actor, now());
}

export function notify(vendorId: number, orderId: number | null, kind: string, text: string) {
  db().prepare("INSERT INTO notifications (vendor_id, order_id, kind, text, at) VALUES (?, ?, ?, ?, ?)").run(vendorId, orderId, kind, text, now());
}

export function recordPayment(p: {
  vendorId: number;
  orderId?: number;
  riderId?: number;
  type: "delivery_fee" | "item" | "rider_payout" | "fee_refund" | "item_refund";
  direction: "in" | "out";
  amount: number;
  status: string;
  paymentHash?: string;
}) {
  db()
    .prepare("INSERT INTO payments (vendor_id, order_id, rider_id, type, direction, amount, status, payment_hash, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(p.vendorId, p.orderId ?? null, p.riderId ?? null, p.type, p.direction, p.amount, p.status, p.paymentHash ?? null, now());
}

export function setPaymentStatus(orderId: number, type: string, status: string) {
  db().prepare("UPDATE payments SET status = ?, at = ? WHERE order_id = ? AND type = ?").run(status, now(), orderId, type);
}

export const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
