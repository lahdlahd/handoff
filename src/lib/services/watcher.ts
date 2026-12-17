import { config } from "../config";
import { db, now } from "../db";
import { fiber } from "../fiber";
import { logEvent, naira, notify, OrderRow, updateOrder } from "./common";
import { markRefunded, refreshFee, refreshLock, trySettle } from "./orders";

// Runs every few seconds on the server:
//  - picks up payments that arrived (fee paid, price locked)
//  - retries settling for codes accepted while the network was down
//  - uses the LOCK expiry (never the invoice expiry) for refunds, "expiring soon" and pre-expiry cancel

export async function watcherTick() {
  const d = db();
  const active = d
    .prepare("SELECT * FROM orders WHERE status IN ('awaiting_payment','locked','out_for_delivery','settling','refunding')")
    .all() as OrderRow[];

  for (const start of active) {
    try {
      let o = start;
      if (o.status === "awaiting_payment") {
        o = await refreshFee(o);
        o = await refreshLock(o);
        continue;
      }
      if (o.status === "settling") {
        await trySettle(o);
        continue;
      }
      if (!o.payment_hash) continue;

      // locked / out_for_delivery / refunding
      const s = await fiber().getInvoiceStatus(o.payment_hash);
      if (s === "Cancelled" || s === "Expired") {
        markRefunded(o, `Lock ended on the vendor's node (${s}) — ${naira(o.price)} returned to the buyer`, o.status === "refunding" ? "refunded" : "expired");
        continue;
      }
      if (s === "Paid") continue; // settled elsewhere; the settle path records it

      // A cancel that failed earlier (node offline): try again.
      if (o.status === "refunding" && config.refundMode === "cancel") {
        try {
          await fiber().cancelInvoice(o.payment_hash);
          markRefunded(o, "Cancelled on the vendor's node — refunded to the buyer");
        } catch (e) {
          logEvent(o.id, "refund_retry", (e as Error).message);
        }
        continue;
      }

      // Delivery deadline passed without payment: cancel the lock so the buyer is refunded now.
      if (o.delivery_deadline_at && ["locked", "out_for_delivery"].includes(o.status) && now() > o.delivery_deadline_at) {
        try {
          await fiber().cancelInvoice(o.payment_hash);
          markRefunded(o, `Not delivered by the deadline — lock cancelled, ${naira(o.price)} refunded to the buyer`, "expired");
          notify(o.vendor_id, o.id, "deadline", `Order #${o.id}: missed the delivery deadline. If you were at fault, refund the delivery fee.`);
        } catch (e) {
          logEvent(o.id, "deadline_cancel_failed", (e as Error).message);
        }
        continue;
      }

      // Avoid a force-close: cancel the held payment shortly before the vendor-side lock ends (if enabled).
      if (config.preExpiryCancelMs > 0 && o.vendor_lock_expires_at && now() > o.vendor_lock_expires_at - config.preExpiryCancelMs) {
        try {
          await fiber().cancelInvoice(o.payment_hash);
          markRefunded(o, "Cancelled before the lock ended (to keep the channel open)", o.status === "refunding" ? "refunded" : "expired");
        } catch (e) {
          logEvent(o.id, "pre_expiry_cancel_failed", (e as Error).message);
        }
        continue;
      }

      // The node hasn't reported the end yet, but the buyer's lock time has passed.
      if (o.lock_expires_at && now() > o.lock_expires_at + 10 * 60_000) {
        markRefunded(o, "Lock time passed; the network returns the payment to the buyer", o.status === "refunding" ? "refunded" : "expired");
        continue;
      }

      const due = o.delivery_deadline_at ?? o.lock_expires_at;
      if (due && due - now() < config.expiringSoonMs) {
        const already = d.prepare("SELECT 1 FROM notifications WHERE order_id = ? AND kind = 'expiring'").get(o.id);
        if (!already) {
          notify(o.vendor_id, o.id, "expiring", `Order #${o.id}: delivery deadline soon — deliver or the money returns to the buyer`);
          logEvent(o.id, "expiring_soon", `Delivery deadline ${new Date(due).toISOString()}`);
        }
      }
    } catch (e) {
      // Node offline or a single bad order: keep going; the next tick tries again.
      d.prepare("UPDATE orders SET settle_last_error = ? WHERE id = ? AND status = 'settling'").run((e as Error).message, start.id);
    }
  }
}

type G = typeof globalThis & { __handoffWatcher?: NodeJS.Timeout; __handoffTickRunning?: boolean };

export function startWatcher() {
  const g = globalThis as G;
  if (g.__handoffWatcher) return;
  g.__handoffWatcher = setInterval(async () => {
    if (g.__handoffTickRunning) return;
    g.__handoffTickRunning = true;
    try {
      await watcherTick();
    } finally {
      g.__handoffTickRunning = false;
    }
  }, config.watcherIntervalMs);
  console.log(`[handoff] watcher started (every ${config.watcherIntervalMs} ms, fiber=${config.fiberMode}, refunds=${config.refundMode})`);
}

// Only used in the smoke test to check timing.
export const _updateOrderForTest = updateOrder;
