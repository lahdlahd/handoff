import { config } from "../config";
import { db, now } from "../db";
import { fiber, toNaira } from "../fiber";
import { STATUS, STATUS_FILTERS, StatusKey } from "../status";
import { getVendor, OrderRow, RiderRow, VendorRow } from "./common";
import { checkoutLink } from "./orders";

// Shapes data for the screens. Each audience sees only what its job needs.

type EventRow = { id: number; type: string; detail: string | null; actor: string | null; at: number };

const TIMELINE: { key: string; label: string; at: (o: OrderRow) => number | null }[] = [
  { key: "created", label: "Created", at: (o) => o.created_at },
  { key: "fee_paid", label: "Delivery fee paid", at: (o) => o.fee_paid_at },
  { key: "locked", label: "Locked", at: (o) => o.locked_at },
  { key: "out_for_delivery", label: "Out for delivery", at: (o) => o.out_at },
  { key: "code_scanned", label: "Code scanned", at: (o) => o.scanned_at },
  { key: "paid", label: "Paid", at: (o) => o.paid_at },
];

export function timeline(o: OrderRow) {
  const steps = TIMELINE.map((s) => ({ key: s.key, label: s.label, at: s.at(o), done: !!s.at(o) }));
  if (["refunding", "refunded", "expired", "cancelled"].includes(o.status)) {
    const cut = steps.findIndex((s) => !s.done);
    const tail = {
      key: o.status,
      label: STATUS[o.status as StatusKey].label,
      at: o.refunded_at ?? o.cancelled_at ?? o.refund_requested_at,
      done: o.status !== "refunding",
    };
    return [...steps.slice(0, cut === -1 ? steps.length : cut), tail];
  }
  return steps;
}

function riderName(id: number | null) {
  if (!id) return null;
  const r = db().prepare("SELECT id, name, phone FROM riders WHERE id = ?").get(id) as Pick<RiderRow, "id" | "name" | "phone"> | undefined;
  return r ? { id: r.id, name: r.name ?? "Invited rider", phone: r.phone } : null;
}

function refundNote(o: OrderRow) {
  if (!o.lock_expires_at) return null;
  return {
    at: o.lock_expires_at,
    source: o.lock_expiry_source,
    measured: config.measuredRefundMs > 0,
  };
}

function base(o: OrderRow) {
  const v = getVendor(o.vendor_id);
  return {
    id: o.id,
    number: `#${o.id}`,
    publicId: o.public_id,
    vendor: { name: v.name, logoUrl: v.logo_url, phone: v.phone },
    item: { name: o.item_name, photo: o.item_photo },
    price: o.price,
    deliveryFee: o.delivery_fee,
    status: o.status,
    statusLabel: STATUS[o.status as StatusKey].label,
    tone: STATUS[o.status as StatusKey].tone,
    feePaid: !!o.fee_paid_at,
    feeRefunded: !!o.fee_refunded_at,
    lockedAt: o.locked_at,
    lockExpiresAt: o.lock_expires_at,
    lockExpirySource: o.lock_expiry_source,
    /** What countdowns show: refund in seconds if not delivered by then. */
    deliveryDeadlineAt: o.delivery_deadline_at,
    invoiceExpiresAt: o.invoice_expires_at,
    refund: refundNote(o),
    timeline: timeline(o),
    createdAt: o.created_at,
    paidAt: o.paid_at,
  };
}

export function vendorOrderView(o: OrderRow) {
  const events = db().prepare("SELECT id, type, detail, actor, at FROM events WHERE order_id = ? ORDER BY at, id").all(o.id) as EventRow[];
  const reports = db().prepare("SELECT kind, message, at FROM reports WHERE order_id = ? ORDER BY at").all(o.id);
  return {
    ...base(o),
    buyer: { name: o.buyer_name, phone: o.buyer_phone, address: o.delivery_address },
    note: o.note,
    rider: riderName(o.rider_id),
    checkoutLink: checkoutLink(o),
    settling: o.status === "settling" ? { attempts: o.settle_attempts, lastError: o.settle_last_error } : null,
    cancelReason: o.cancel_reason,
    expiringSoon: !!(o.delivery_deadline_at ?? o.lock_expires_at) && ["locked", "out_for_delivery"].includes(o.status) && (o.delivery_deadline_at ?? o.lock_expires_at)! - now() < config.expiringSoonMs,
    activity: events,
    reports,
    actions: {
      canAssignRider: ["awaiting_payment", "locked", "out_for_delivery"].includes(o.status),
      canMarkOut: o.status === "locked",
      canEnterCode: ["locked", "out_for_delivery", "settling"].includes(o.status),
      canCancel: ["awaiting_payment", "locked", "out_for_delivery"].includes(o.status),
      canRefundFee: !!o.fee_paid_at && !o.fee_refunded_at && o.delivery_fee > 0 && o.status !== "paid",
    },
  };
}

/** Buyer sees their order, never the release code (it lives only on their device). */
export function buyerOrderView(o: OrderRow) {
  const r = riderName(o.rider_id);
  return {
    ...base(o),
    buyer: { name: o.buyer_name },
    deliveryAddress: o.delivery_address,
    rider: r,
    paymentHash: o.payment_hash,
    feeInvoice: o.fee_paid_at ? null : o.fee_invoice,
    holdInvoice: o.locked_at ? null : o.hold_invoice,
    demoWallet: true,
  };
}

/** Rider gets the order hash so the code check works offline. */
export function riderDeliveryView(o: OrderRow) {
  return {
    ...base(o),
    buyer: { name: o.buyer_name, phone: o.buyer_phone, address: o.delivery_address },
    area: o.delivery_address.split(",").slice(-1)[0]?.trim() ?? o.delivery_address,
    paymentHash: o.payment_hash,
    note: o.note,
  };
}

export function listOrders(vendorId: number, filterKey = "all", q = "") {
  const f = STATUS_FILTERS.find((x) => x.key === filterKey) ?? STATUS_FILTERS[0];
  let sql = "SELECT * FROM orders WHERE vendor_id = ?";
  const args: unknown[] = [vendorId];
  if (f.statuses.length) {
    sql += ` AND status IN (${f.statuses.map(() => "?").join(",")})`;
    args.push(...f.statuses);
  }
  if (q.trim()) {
    sql += " AND (CAST(id AS TEXT) LIKE ? OR buyer_name LIKE ? OR item_name LIKE ?)";
    const like = `%${q.trim().replace(/^#/, "")}%`;
    args.push(like, like, like);
  }
  sql += " ORDER BY created_at DESC LIMIT 200";
  const rows = db().prepare(sql).all(...args) as OrderRow[];
  const counts = db().prepare("SELECT status, COUNT(*) n FROM orders WHERE vendor_id = ? GROUP BY status").all(vendorId) as { status: string; n: number }[];
  return {
    orders: rows.map((o) => ({
      id: o.id,
      number: `#${o.id}`,
      item: o.item_name,
      buyer: o.buyer_name,
      amount: o.price,
      status: o.status,
      statusLabel: STATUS[o.status as StatusKey].label,
      tone: STATUS[o.status as StatusKey].tone,
      rider: riderName(o.rider_id)?.name ?? null,
      createdAt: o.created_at,
      lockExpiresAt: o.lock_expires_at,
      deliveryDeadlineAt: o.delivery_deadline_at,
    })),
    filters: STATUS_FILTERS.map((x) => ({
      key: x.key,
      label: x.label,
      count: x.statuses.length ? counts.filter((c) => (x.statuses as string[]).includes(c.status)).reduce((s, c) => s + c.n, 0) : counts.reduce((s, c) => s + c.n, 0),
    })),
  };
}

export function dashboard(vendorId: number) {
  const d = db();
  const v = getVendor(vendorId);
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const weekAgo = now() - 7 * 86_400_000;
  const locked = d.prepare("SELECT COUNT(*) n, COALESCE(SUM(price),0) s FROM orders WHERE vendor_id = ? AND status IN ('locked','out_for_delivery','settling')").get(vendorId) as { n: number; s: number };
  const paidToday = d.prepare("SELECT COALESCE(SUM(price),0) s, COUNT(*) n FROM orders WHERE vendor_id = ? AND status = 'paid' AND paid_at >= ?").get(vendorId, dayStart.getTime()) as { s: number; n: number };
  const out = d.prepare("SELECT COUNT(*) n FROM orders WHERE vendor_id = ? AND status IN ('out_for_delivery','settling')").get(vendorId) as { n: number };
  const refundedWeek = d.prepare("SELECT COUNT(*) n FROM orders WHERE vendor_id = ? AND status IN ('refunded','expired') AND refunded_at >= ?").get(vendorId, weekAgo) as { n: number };

  const attention: { orderId: number; text: string; action: "open" | "assign_rider" | "mark_out" | "retry" | "report" }[] = [];
  const active = d.prepare("SELECT * FROM orders WHERE vendor_id = ? AND status IN ('locked','out_for_delivery','settling') ORDER BY COALESCE(delivery_deadline_at, lock_expires_at)").all(vendorId) as OrderRow[];
  for (const o of active) {
    if (o.status === "settling") attention.push({ orderId: o.id, text: `Order #${o.id} — code accepted, payment settling (retrying)`, action: "retry" });
    else if ((o.delivery_deadline_at ?? o.lock_expires_at) && (o.delivery_deadline_at ?? o.lock_expires_at)! - now() < config.expiringSoonMs) attention.push({ orderId: o.id, text: `Order #${o.id} — delivery deadline soon`, action: "open" });
    else if (o.status === "locked" && !o.rider_id) attention.push({ orderId: o.id, text: `Order #${o.id} — locked, assign a rider`, action: "assign_rider" });
    else if (o.status === "locked") attention.push({ orderId: o.id, text: `Order #${o.id} — locked, mark out for delivery`, action: "mark_out" });
  }
  const reports = d
    .prepare("SELECT r.order_id, r.kind FROM reports r JOIN orders o ON o.id = r.order_id WHERE o.vendor_id = ? AND o.status NOT IN ('paid','refunded','expired','cancelled') ORDER BY r.at DESC")
    .all(vendorId) as { order_id: number; kind: string }[];
  for (const r of reports) attention.push({ orderId: r.order_id, text: `Order #${r.order_id} — buyer reported ${r.kind.replace(/_/g, " ")}`, action: "report" });

  const notifications = d.prepare("SELECT id, order_id, kind, text, read_at, at FROM notifications WHERE vendor_id = ? ORDER BY at DESC LIMIT 20").all(vendorId);
  return {
    vendor: { id: v.id, name: v.name },
    tiles: {
      lockedNow: { amount: locked.s, orders: locked.n },
      paidToday: { amount: paidToday.s, orders: paidToday.n },
      outForDelivery: out.n,
      refundedThisWeek: refundedWeek.n,
    },
    attention,
    recent: listOrders(vendorId).orders.slice(0, 8),
    notifications,
  };
}

export async function money(vendorId: number) {
  const d = db();
  const weekAgo = now() - 7 * 86_400_000;
  const sum = (sql: string, ...a: unknown[]) => (d.prepare(sql).get(...a) as { s: number }).s;
  const node = await fiber().status();
  const payments = d
    .prepare("SELECT p.*, r.name rider_name FROM payments p LEFT JOIN riders r ON r.id = p.rider_id WHERE p.vendor_id = ? ORDER BY p.at DESC LIMIT 500")
    .all(vendorId) as { id: number; order_id: number | null; type: string; direction: string; amount: number; status: string; payment_hash: string | null; at: number; rider_name: string | null }[];
  return {
    tiles: {
      nodeBalance: node.localBalance !== undefined ? toNaira(node.localBalance) : null,
      channelCapacity: node.capacity !== undefined ? toNaira(node.capacity) : null,
      paidThisWeek: sum("SELECT COALESCE(SUM(price),0) s FROM orders WHERE vendor_id = ? AND status='paid' AND paid_at >= ?", vendorId, weekAgo),
      deliveryFees: sum("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE vendor_id = ? AND type='delivery_fee' AND status='paid'", vendorId),
      riderPayouts: sum("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE vendor_id = ? AND type='rider_payout' AND status IN ('paid','owed')", vendorId),
    },
    payments,
    node: nodeView(node),
    rate: { nairaPerUnit: config.nairaPerUnit, unit: config.unitName },
  };
}

export function moneyCsv(rows: Awaited<ReturnType<typeof money>>["payments"]) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["date", "order", "type", "direction", "amount_naira", "status", "rider", "payment_hash"];
  const lines = rows.map((p) => [new Date(p.at).toISOString(), p.order_id ? `#${p.order_id}` : "", p.type, p.direction, p.amount, p.status, p.rider_name ?? "", p.payment_hash ?? ""].map(esc).join(","));
  return [head.join(","), ...lines].join("\n");
}

export function nodeView(n: Awaited<ReturnType<ReturnType<typeof fiber>["status"]>>) {
  return {
    online: n.online,
    mode: config.fiberMode,
    network: config.currency === "Fibb" ? "CKB mainnet" : "CKB testnet",
    pubkey: n.pubkey ?? null,
    channels: (n.channels ?? []).map((c) => ({
      ...c,
      localBalance: toNaira(c.localBalance),
      remoteBalance: toNaira(c.remoteBalance),
      explorerUrl: c.fundingTx ? `${config.explorerUrl}/transaction/${c.fundingTx}` : null,
    })),
    error: n.error ?? null,
  };
}

export function ridersList(vendorId: number) {
  const rows = db()
    .prepare(
      `SELECT r.*,
        (SELECT COUNT(*) FROM orders o WHERE o.rider_id = r.id AND o.status IN ('locked','out_for_delivery','settling')) active,
        (SELECT COUNT(*) FROM orders o WHERE o.rider_id = r.id AND o.status = 'paid') delivered,
        (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.rider_id = r.id AND p.type='rider_payout' AND p.status='paid') total_paid,
        (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.rider_id = r.id AND p.type='rider_payout' AND p.status='owed') total_owed
       FROM riders r WHERE r.vendor_id = ? AND r.removed_at IS NULL ORDER BY r.created_at DESC`
    )
    .all(vendorId) as (RiderRow & { active: number; delivered: number; total_paid: number; total_owed: number })[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name ?? "Invited rider",
    phone: r.phone,
    joined: !!r.joined_at,
    inviteLink: `${config.appUrl}/join/${r.invite_code}`,
    activeDeliveries: r.active,
    delivered: r.delivered,
    totalPaid: r.total_paid,
    totalOwed: r.total_owed,
  }));
}

export function riderDeliveries(riderId: number) {
  const rows = db()
    .prepare("SELECT * FROM orders WHERE rider_id = ? AND status NOT IN ('cancelled') ORDER BY CASE WHEN status IN ('locked','out_for_delivery','settling') THEN 0 ELSE 1 END, created_at DESC LIMIT 100")
    .all(riderId) as OrderRow[];
  return rows.map(riderDeliveryView);
}

export function riderEarnings(riderId: number) {
  const weekAgo = now() - 7 * 86_400_000;
  const rows = db()
    .prepare("SELECT p.order_id, p.amount, p.status, p.at, o.item_name FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.rider_id = ? AND p.type = 'rider_payout' ORDER BY p.at DESC")
    .all(riderId) as { order_id: number; amount: number; status: string; at: number; item_name: string }[];
  return {
    thisWeek: rows.filter((r) => r.at >= weekAgo && r.status !== "failed").reduce((s, r) => s + r.amount, 0),
    total: rows.filter((r) => r.status !== "failed").reduce((s, r) => s + r.amount, 0),
    deliveries: rows.map((r) => ({ orderId: r.order_id, number: `#${r.order_id}`, item: r.item_name, fee: r.amount, status: r.status, at: r.at })),
  };
}

/**
 * Public "Verify a payment". Reads the status from the vendor's node at the moment of the check,
 * so a screenshot can't fake it.
 */
export async function verify(query: string) {
  const q = query.trim().replace(/^#/, "");
  const o = (/^\d+$/.test(q)
    ? db().prepare("SELECT * FROM orders WHERE id = ?").get(Number(q))
    : db().prepare("SELECT * FROM orders WHERE public_id = ?").get(q)) as OrderRow | undefined;
  if (!o) return { found: false as const };
  let nodeStatus: string | null = null;
  let checkedLive = false;
  // No hold invoice was ever made: nothing can have been paid, so there is nothing to ask the node.
  const noPayment = !o.payment_hash;
  if (o.payment_hash) {
    try {
      nodeStatus = await fiber().getInvoiceStatus(o.payment_hash);
      checkedLive = true;
    } catch {
      checkedLive = false;
    }
  }
  const v = getVendor(o.vendor_id);
  const plain =
    nodeStatus === "Paid" || o.status === "paid"
      ? "paid"
      : nodeStatus === "Received"
        ? "locked"
        : ["refunded", "expired"].includes(o.status) || nodeStatus === "Cancelled" || nodeStatus === "Expired"
          ? "refunded"
          : "not_paid";
  return {
    found: true as const,
    number: `#${o.id}`,
    vendor: v.name,
    item: o.item_name,
    price: o.price,
    result: plain, // paid | locked | refunded | not_paid
    checkedLive,
    noPayment,
    checkedAt: now(),
  };
}

// ---------- Demo section ----------

export function demoVendor(): VendorRow | undefined {
  return db().prepare("SELECT * FROM vendors WHERE is_demo = 1 ORDER BY id LIMIT 1").get() as VendorRow | undefined;
}

/** "Our test runs": built from the demo shop's real orders. */
export async function demoTestRuns() {
  const v = demoVendor();
  if (!v) return null;
  const rows = db()
    .prepare("SELECT * FROM orders WHERE vendor_id = ? AND status IN ('paid','refunded','expired') ORDER BY created_at DESC")
    .all(v.id) as OrderRow[];
  const fakeStopped = db()
    .prepare("SELECT COUNT(*) n FROM events e JOIN orders o ON o.id = e.order_id WHERE o.vendor_id = ? AND e.type = 'code_rejected'")
    .get(v.id) as { n: number };
  const scanTimes = rows.filter((o) => o.paid_at && o.scanned_at).map((o) => (o.paid_at! - o.scanned_at!) / 1000);
  const node = await fiber().status();
  return {
    stats: {
      testOrders: rows.length,
      paid: rows.filter((o) => o.status === "paid").length,
      refunded: rows.filter((o) => o.status !== "paid").length,
      fakeCodesStopped: fakeStopped.n,
      avgScanToPaidSec: scanTimes.length ? Math.round((scanTimes.reduce((a, b) => a + b, 0) / scanTimes.length) * 10) / 10 : null,
    },
    orders: rows.map((o) => ({
      number: `#${o.id}`,
      id: o.id,
      item: o.item_name,
      outcome: STATUS[o.status as StatusKey].label,
      tone: STATUS[o.status as StatusKey].tone,
      lockedAt: o.locked_at,
      settledAt: o.paid_at ?? o.refunded_at,
      scanToPaidSec: o.paid_at && o.scanned_at ? Math.round((o.paid_at - o.scanned_at) / 100) / 10 : null,
    })),
    node: nodeView(node),
    hubPubkey: process.env.HUB_PUBKEY ?? null,
  };
}
