import { nanoid } from "nanoid";
import { config } from "../config";
import { db, now } from "../db";
import { fiber, toBaseUnits } from "../fiber";
import { codeMatches, parseCode } from "../release-code";
import {
  AppError,
  getOrder,
  getOrderByPublicId,
  getVendor,
  logEvent,
  naira,
  notify,
  OrderRow,
  OrderStatus,
  recordPayment,
  RiderRow,
  setPaymentStatus,
  updateOrder,
} from "./common";

// The order flow. Every money step goes through the vendor's Fiber node; the status
// people see comes from the node, never from the buyer's phone.

export interface CreateOrderInput {
  itemName: string;
  itemPhoto?: string | null;
  price: number;
  deliveryFee: number;
  buyerName: string;
  buyerPhone: string;
  deliveryAddress: string;
  note?: string | null;
}

export function createOrder(vendorId: number, input: CreateOrderInput): OrderRow {
  if (!input.itemName.trim()) throw new AppError("Add the item name");
  if (!(input.price > 0)) throw new AppError("Price must be more than ₦0");
  if (input.deliveryFee < 0) throw new AppError("Delivery fee can't be negative");
  const r = db()
    .prepare(
      `INSERT INTO orders (public_id, vendor_id, item_name, item_photo, price, delivery_fee, buyer_name, buyer_phone, delivery_address, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_payment', ?)`
    )
    .run(
      nanoid(12),
      vendorId,
      input.itemName.trim(),
      input.itemPhoto ?? null,
      Math.round(input.price),
      Math.round(input.deliveryFee),
      input.buyerName.trim(),
      input.buyerPhone.trim(),
      input.deliveryAddress.trim(),
      input.note?.trim() || null,
      now()
    );
  const id = Number(r.lastInsertRowid);
  logEvent(id, "created", `${input.itemName} · ${naira(input.price)} + ${naira(input.deliveryFee)} delivery`, "vendor");
  return getOrder(id);
}

export function checkoutLink(o: OrderRow) {
  return `${config.appUrl}/pay/${o.public_id}`;
}

// ---------- Buyer: delivery fee ----------

/** Creates (or reuses) the delivery-fee invoice. A normal invoice: paid straight to the vendor. */
export async function getFeeInvoice(publicId: string) {
  let o = getOrderByPublicId(publicId);
  if (o.fee_paid_at) return { invoice: o.fee_invoice, paid: true };
  if (o.status !== "awaiting_payment") throw new AppError("This order can't take payments now");
  if (o.delivery_fee === 0) {
    updateOrder(o.id, { fee_paid_at: now() });
    logEvent(o.id, "fee_paid", "No delivery fee on this order");
    return { invoice: null, paid: true };
  }
  if (o.fee_invoice && o.fee_payment_hash) {
    const s = await fiber().getInvoiceStatus(o.fee_payment_hash);
    if (s === "Open") return { invoice: o.fee_invoice, paid: false };
    if (s === "Paid") {
      await refreshFee(o);
      return { invoice: o.fee_invoice, paid: true };
    }
  }
  const inv = await fiber().newInvoice({
    amount: toBaseUnits(o.delivery_fee),
    description: `Handoff #${o.id} delivery fee`,
    expirySec: config.invoiceExpirySec,
  });
  updateOrder(o.id, { fee_invoice: inv.invoice, fee_payment_hash: inv.paymentHash });
  o = getOrder(o.id);
  return { invoice: o.fee_invoice, paid: false };
}

export async function refreshFee(o: OrderRow): Promise<OrderRow> {
  if (o.fee_paid_at || !o.fee_payment_hash) return o;
  const s = await fiber().getInvoiceStatus(o.fee_payment_hash);
  if (s === "Paid") {
    updateOrder(o.id, { fee_paid_at: now() });
    recordPayment({ vendorId: o.vendor_id, orderId: o.id, type: "delivery_fee", direction: "in", amount: o.delivery_fee, status: "paid", paymentHash: o.fee_payment_hash });
    logEvent(o.id, "fee_paid", `Delivery fee ${naira(o.delivery_fee)} paid`, "buyer");
  }
  return getOrder(o.id);
}

// ---------- Buyer: lock the price ----------

/**
 * The buyer's browser sends only the sha256 hash of its secret. The vendor node makes a
 * hold invoice from it. The vendor never sees the secret.
 */
export async function getHoldInvoice(publicId: string, paymentHash: string) {
  const hash = paymentHash.toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(hash)) throw new AppError("Invalid payment hash");
  let o = getOrderByPublicId(publicId);
  o = await refreshFee(o);
  if (!o.fee_paid_at) throw new AppError("Pay the delivery fee first");
  if (o.status !== "awaiting_payment") throw new AppError("This order is already locked or closed");

  if (o.payment_hash && o.hold_invoice) {
    const s = await fiber().getInvoiceStatus(o.payment_hash);
    if (s === "Received" || s === "Paid") {
      await refreshLock(o);
      throw new AppError("This order is already locked");
    }
    if (o.payment_hash === hash && s === "Open") return { invoice: o.hold_invoice, expiresAt: o.invoice_expires_at };
    // A new device or a cleared browser made a new secret: replace the unpaid invoice.
    if (s === "Open") await fiber().cancelInvoice(o.payment_hash).catch(() => undefined);
  }

  const inv = await fiber().newInvoice({
    amount: toBaseUnits(o.price),
    description: `Handoff #${o.id} ${o.item_name}`,
    paymentHash: hash,
    expirySec: config.invoiceExpirySec,
    finalExpiryDeltaMs: config.finalExpiryDeltaMs,
  });
  const expiresAt = now() + config.invoiceExpirySec * 1000;
  updateOrder(o.id, { payment_hash: hash, hold_invoice: inv.invoice, invoice_expires_at: expiresAt });
  logEvent(o.id, "lock_invoice_created", `Buyer can lock ${naira(o.price)} until ${new Date(expiresAt).toISOString()}`, "buyer");
  return { invoice: inv.invoice, expiresAt };
}

function computeLockExpiry(lockedAt: number, nodeExpiry?: number, buyerNodeExpiry?: number) {
  const vendorEnd = nodeExpiry ?? lockedAt + config.finalExpiryDeltaMs;
  // Both ends read from the nodes: concrete, not estimated.
  if (buyerNodeExpiry) return { vendorEnd, buyerEnd: buyerNodeExpiry, source: "node" as const };
  if (config.measuredRefundMs > 0) return { vendorEnd, buyerEnd: lockedAt + config.measuredRefundMs, source: "measured" as const };
  if (nodeExpiry) return { vendorEnd, buyerEnd: nodeExpiry + config.hops * config.hopDeltaMs, source: "node" as const };
  return { vendorEnd, buyerEnd: vendorEnd + config.hops * config.hopDeltaMs, source: "estimate" as const };
}

/** Reads the hold invoice from the vendor node; marks the order Locked once the payment has arrived. */
export async function refreshLock(o: OrderRow): Promise<OrderRow> {
  if (o.locked_at || !o.payment_hash || o.status !== "awaiting_payment") return o;
  const s = await fiber().getInvoiceStatus(o.payment_hash);
  if (s === "Received") {
    const lockedAt = now();
    const nodeExpiry = await fiber().heldLockExpiry(o.payment_hash);
    const buyerExpiry = await fiber().buyerLockExpiry(o.payment_hash);
    const e = computeLockExpiry(lockedAt, nodeExpiry, buyerExpiry);
    const deadline = Math.min(lockedAt + config.deliveryDeadlineMs, e.vendorEnd - config.deadlineMarginMs);
    updateOrder(o.id, {
      status: "locked",
      locked_at: lockedAt,
      vendor_lock_expires_at: e.vendorEnd,
      lock_expires_at: e.buyerEnd,
      lock_expiry_source: e.source,
      delivery_deadline_at: deadline,
    });
    recordPayment({ vendorId: o.vendor_id, orderId: o.id, type: "item", direction: "in", amount: o.price, status: "locked", paymentHash: o.payment_hash });
    logEvent(o.id, "locked", `${naira(o.price)} locked on the vendor's node. Delivery deadline ${new Date(deadline).toISOString()}; if Handoff is offline, the network returns it at ${new Date(e.buyerEnd).toISOString()} (${e.source}).`, "buyer");
    notify(o.vendor_id, o.id, "locked", `Order #${o.id}: ${naira(o.price)} locked — safe to dispatch`);
    // Demo shop only: give the order to the demo rider, so "Try it yourself" works without three people.
    const v = getVendor(o.vendor_id);
    if (v.is_demo && !o.rider_id) {
      const r = db().prepare("SELECT id, name FROM riders WHERE vendor_id = ? AND removed_at IS NULL AND joined_at IS NOT NULL ORDER BY id LIMIT 1").get(v.id) as { id: number; name: string } | undefined;
      if (r) {
        updateOrder(o.id, { rider_id: r.id });
        logEvent(o.id, "rider_assigned", `Demo shop: ${r.name} assigned automatically`, "system");
      }
    }
  } else if (s === "Expired" && !o.locked_at) {
    // The buyer didn't pay in time. The order stays open; a new lock invoice is made on the next try.
    updateOrder(o.id, { payment_hash: null, hold_invoice: null, invoice_expires_at: null });
    logEvent(o.id, "lock_invoice_expired", "Buyer didn't lock in time; a new lock can be started");
  }
  return getOrder(o.id);
}

/** Demo wallet / server-side buyer node: pays the fee or the lock invoice. */
export async function demoPay(publicId: string, which: "fee" | "lock") {
  let o = getOrderByPublicId(publicId);
  const invoice = which === "fee" ? o.fee_invoice : o.hold_invoice;
  if (!invoice) throw new AppError(which === "fee" ? "No delivery-fee invoice yet" : "No lock invoice yet");
  const r = await fiber().buyerPay(invoice);
  if (r.status === "Failed") throw new AppError(`Payment failed: ${r.error ?? "unknown error"}`);
  // A held payment shows as Received on the vendor node within a moment; poll briefly.
  for (let i = 0; i < 20; i++) {
    o = which === "fee" ? await refreshFee(getOrder(o.id)) : await refreshLock(getOrder(o.id));
    if ((which === "fee" && o.fee_paid_at) || (which === "lock" && o.locked_at)) break;
    await new Promise((res) => setTimeout(res, 500));
  }
  return o;
}

// ---------- Vendor actions ----------

export function assignRider(vendorId: number, orderId: number, riderId: number | null) {
  const o = ownOrder(vendorId, orderId);
  if (riderId !== null) {
    const r = db().prepare("SELECT * FROM riders WHERE id = ? AND vendor_id = ? AND removed_at IS NULL").get(riderId, vendorId) as RiderRow | undefined;
    if (!r) throw new AppError("Rider not found");
    logEvent(o.id, "rider_assigned", r.name ?? `Rider ${r.id}`, "vendor");
  }
  updateOrder(o.id, { rider_id: riderId });
  return getOrder(o.id);
}

export function markOutForDelivery(vendorId: number, orderId: number) {
  const o = ownOrder(vendorId, orderId);
  if (o.status !== "locked") throw new AppError("Only a locked order can go out for delivery");
  if (!o.rider_id) throw new AppError("Assign a rider first");
  updateOrder(o.id, { status: "out_for_delivery", out_at: now() });
  logEvent(o.id, "out_for_delivery", undefined, "vendor");
  return getOrder(o.id);
}

/**
 * The release step: the code shown at the door. The hash check is the same one the rider app
 * runs offline. After a match the code is kept only until the vendor's node has settled.
 */
export async function releaseWithCode(orderId: number, code: string, actor: "rider" | "vendor") {
  const o = getOrder(orderId);
  if (!o.payment_hash) throw new AppError("This order has no locked payment");
  if (o.status === "paid") return { valid: true, status: "paid" as OrderStatus, order: o };
  if (!["locked", "out_for_delivery", "settling"].includes(o.status)) throw new AppError(`Can't release: order is ${o.status.replace(/_/g, " ")}`);
  const ok = await codeMatches(code, o.payment_hash);
  if (!ok) {
    logEvent(o.id, "code_rejected", "Code didn't match this order", actor);
    return { valid: false, status: o.status, order: o };
  }
  if (!o.scanned_at) {
    updateOrder(o.id, { status: "settling", scanned_at: now(), pending_release_code: parseCode(code) });
    logEvent(o.id, "code_scanned", actor === "vendor" ? "Code entered by the vendor" : "Code scanned by the rider", actor);
  }
  const after = await trySettle(getOrder(o.id));
  return { valid: true, status: after.status, order: after };
}

/** Settles on the vendor node. On failure the order stays 'settling' and the watcher retries. */
export async function trySettle(o: OrderRow): Promise<OrderRow> {
  if (o.status !== "settling" || !o.pending_release_code || !o.payment_hash) return o;
  try {
    const s = await fiber().getInvoiceStatus(o.payment_hash);
    if (s !== "Paid") await fiber().settleInvoice(o.payment_hash, o.pending_release_code);
    const paidAt = now();
    updateOrder(o.id, { status: "paid", paid_at: paidAt, pending_release_code: null, settle_last_error: null, settle_attempts: o.settle_attempts + 1 });
    setPaymentStatus(o.id, "item", "paid");
    logEvent(o.id, "paid", `${naira(o.price)} paid to the vendor${o.scanned_at ? ` (${((paidAt - o.scanned_at) / 1000).toFixed(1)} s after the scan)` : ""}`);
    notify(o.vendor_id, o.id, "paid", `Order #${o.id}: delivered and paid — ${naira(o.price)}`);
    await payRider(getOrder(o.id));
  } catch (e) {
    updateOrder(o.id, { settle_attempts: o.settle_attempts + 1, settle_last_error: (e as Error).message });
    logEvent(o.id, "settle_retry", (e as Error).message);
  }
  return getOrder(o.id);
}

/** Rider's fee, paid right after the vendor's invoice settles. */
async function payRider(o: OrderRow) {
  if (!o.rider_id || o.rider_paid_at) return;
  const v = getVendor(o.vendor_id);
  const r = db().prepare("SELECT * FROM riders WHERE id = ?").get(o.rider_id) as RiderRow;
  if (v.rider_fee <= 0) return;
  const target = r.node_pubkey || config.demoRiderPubkey || undefined;
  if (target || fiber().mode === "mock") {
    try {
      const p = await fiber().payFromVendor({ targetPubkey: target, amount: toBaseUnits(v.rider_fee) });
      recordPayment({ vendorId: v.id, orderId: o.id, riderId: r.id, type: "rider_payout", direction: "out", amount: v.rider_fee, status: p.status === "Failed" ? "failed" : "paid", paymentHash: p.paymentHash });
      if (p.status !== "Failed") updateOrder(o.id, { rider_paid_at: now() });
      logEvent(o.id, "rider_paid", `${naira(v.rider_fee)} to ${r.name ?? "rider"}`);
      return;
    } catch (e) {
      logEvent(o.id, "rider_payout_failed", (e as Error).message);
    }
  }
  // No rider wallet yet: recorded as owed so the vendor can settle it.
  recordPayment({ vendorId: v.id, orderId: o.id, riderId: r.id, type: "rider_payout", direction: "out", amount: v.rider_fee, status: "owed" });
  logEvent(o.id, "rider_owed", `${naira(v.rider_fee)} owed to ${r.name ?? "rider"} (no rider wallet connected)`);
}

/**
 * Vendor cancels. Before the lock: unpaid invoices are cancelled (and a paid delivery fee is
 * refunded, since the vendor is the one cancelling). After the lock: instant refund only if
 * REFUND_MODE=cancel (day-1 test 2); otherwise the money returns at the lock expiry.
 */
export async function cancelOrder(vendorId: number, orderId: number, reason: string) {
  let o = ownOrder(vendorId, orderId);
  if (!reason.trim()) throw new AppError("Give a reason");
  o = await refreshLock(await refreshFee(o));

  if (o.status === "awaiting_payment") {
    if (o.payment_hash) await fiber().cancelInvoice(o.payment_hash).catch(() => undefined);
    if (o.fee_payment_hash && !o.fee_paid_at) await fiber().cancelInvoice(o.fee_payment_hash).catch(() => undefined);
    updateOrder(o.id, { status: "cancelled", cancelled_at: now(), cancel_reason: reason });
    logEvent(o.id, "cancelled", reason, "vendor");
    if (o.fee_paid_at && o.delivery_fee > 0) await refundDeliveryFee(vendorId, o.id, "Order cancelled by the vendor");
    return getOrder(o.id);
  }

  if (["locked", "out_for_delivery"].includes(o.status)) {
    updateOrder(o.id, { refund_requested_at: now(), cancel_reason: reason });
    if (config.refundMode === "cancel") {
      try {
        await fiber().cancelInvoice(o.payment_hash!);
        markRefunded(getOrder(o.id), "Cancelled on the vendor's node — refunded to the buyer now");
        return getOrder(o.id);
      } catch (e) {
        logEvent(o.id, "instant_refund_failed", (e as Error).message);
      }
    }
    updateOrder(o.id, { status: "refunding" });
    logEvent(
      o.id,
      "refund_requested",
      config.refundMode === "cancel"
        ? `${reason}. The payment node didn't answer; the refund is retried automatically.`
        : `${reason}. The locked money returns to the buyer at the lock expiry.`,
      "vendor"
    );
    return getOrder(o.id);
  }
  throw new AppError(`Can't cancel: order is ${o.status.replace(/_/g, " ")}`);
}

export function markRefunded(o: OrderRow, detail: string, status: "refunded" | "expired" = "refunded") {
  updateOrder(o.id, { status, refunded_at: now() });
  setPaymentStatus(o.id, "item", "refunded");
  logEvent(o.id, status, detail);
  notify(o.vendor_id, o.id, status, `Order #${o.id}: ${naira(o.price)} returned to the buyer`);
}

/** Vendor at fault (wrong, damaged or undelivered item): the delivery fee goes back to the buyer. */
export async function refundDeliveryFee(vendorId: number, orderId: number, reason = "Vendor at fault") {
  const o = ownOrder(vendorId, orderId);
  if (!o.fee_paid_at || o.delivery_fee === 0) throw new AppError("No delivery fee was paid");
  if (o.fee_refunded_at) throw new AppError("Delivery fee already refunded");
  const buyerPubkey = process.env.BUYER_PUBKEY;
  let status = "owed";
  let hash: string | undefined;
  if (buyerPubkey || fiber().mode === "mock") {
    const p = await fiber().payFromVendor({ targetPubkey: buyerPubkey, amount: toBaseUnits(o.delivery_fee) });
    status = p.status === "Failed" ? "failed" : "paid";
    hash = p.paymentHash;
  }
  recordPayment({ vendorId, orderId: o.id, type: "fee_refund", direction: "out", amount: o.delivery_fee, status, paymentHash: hash });
  if (status !== "failed") updateOrder(o.id, { fee_refunded_at: now() });
  logEvent(o.id, "fee_refunded", `${naira(o.delivery_fee)} delivery fee ${status === "owed" ? "owed back" : "refunded"} to the buyer — ${reason}`, "vendor");
  return getOrder(o.id);
}

export function reportProblem(publicId: string, kind: string, message?: string) {
  const o = getOrderByPublicId(publicId);
  const kinds = ["wrong_item", "damaged", "not_delivered", "other"];
  if (!kinds.includes(kind)) throw new AppError("Choose what went wrong");
  db().prepare("INSERT INTO reports (order_id, kind, message, at) VALUES (?, ?, ?, ?)").run(o.id, kind, message ?? null, now());
  logEvent(o.id, "problem_reported", `${kind.replace(/_/g, " ")}${message ? `: ${message}` : ""}`, "buyer");
  notify(o.vendor_id, o.id, "problem", `Order #${o.id}: buyer reported ${kind.replace(/_/g, " ")}`);
}

function ownOrder(vendorId: number, orderId: number) {
  const o = getOrder(orderId);
  if (o.vendor_id !== vendorId) throw new AppError("Order not found", 404);
  return o;
}
