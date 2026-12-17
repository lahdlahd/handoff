// End-to-end check of the order flow, using the same services the API calls.
import "./env";
// Works in mock mode (default) and against real nodes (FIBER_MODE=fiber).
//   DB_PATH=data/smoke.db npm run smoke
import { config } from "../src/lib/config";
import { db } from "../src/lib/db";
import { fiber } from "../src/lib/fiber";
import { hashSecret, newSecret, secretToText } from "../src/lib/release-code";
import { inviteRider, joinAsRider, signup } from "../src/lib/services/accounts";
import { getOrder, updateOrder } from "../src/lib/services/common";
import { assignRider, cancelOrder, createOrder, demoPay, getFeeInvoice, getHoldInvoice, markOutForDelivery, releaseWithCode, refundDeliveryFee } from "../src/lib/services/orders";
import { watcherTick } from "../src/lib/services/watcher";
import { verify } from "../src/lib/services/views";

let fails = 0;
const ok = (cond: unknown, msg: string) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) fails++;
};

async function lockedOrder(vendorId: number, riderId: number, name: string) {
  const o = createOrder(vendorId, { itemName: name, price: 15000, deliveryFee: 2000, buyerName: "Ada O.", buyerPhone: "08031234567", deliveryAddress: "12 Allen Ave, Ikeja" });
  await getFeeInvoice(o.public_id);
  await demoPay(o.public_id, "fee");
  const secret = newSecret();
  await getHoldInvoice(o.public_id, await hashSecret(secret));
  await demoPay(o.public_id, "lock");
  assignRider(vendorId, o.id, riderId);
  return { o: getOrder(o.id), secret };
}

(async () => {
  console.log(`fiber=${config.fiberMode} refunds=${config.refundMode} db=${config.dbPath}`);
  const n = await fiber().status();
  ok(n.online, `vendor node online (${n.pubkey?.slice(0, 12)}…)`);

  const v = signup({ name: "Smoke Shop", phone: "0809" + String(Date.now()).slice(-7), password: "password123" });
  const inv = inviteRider(v.id, "Smoke Rider");
  const rider = joinAsRider(inv.invite_code, { name: "Smoke Rider", phone: "08021234567" });

  // 1. Happy path: lock → wrong code → real text code → paid
  const a = await lockedOrder(v.id, rider.id, "Ankara gown");
  ok(a.o.fee_paid_at, "delivery fee paid");
  ok(a.o.status === "locked", `price locked (status ${a.o.status})`);
  ok(a.o.delivery_deadline_at && a.o.delivery_deadline_at > Date.now(), "delivery deadline set");
  markOutForDelivery(v.id, a.o.id);
  const wrong = await releaseWithCode(a.o.id, newSecret(), "rider");
  ok(!wrong.valid && getOrder(a.o.id).status === "out_for_delivery", "wrong code rejected, still locked");
  const right = await releaseWithCode(a.o.id, secretToText(a.secret), "rider");
  ok(right.valid && right.status === "paid", `text code accepted → ${right.status}`);
  ok((await verify(String(a.o.id))).result === "paid", "Verify page says paid");

  // 2. Wrong item: vendor cancels after lock → instant refund (+ delivery fee back)
  const b = await lockedOrder(v.id, rider.id, "Sneakers");
  const c = await cancelOrder(v.id, b.o.id, "Wrong item");
  ok(c.status === (config.refundMode === "cancel" ? "refunded" : "refunding"), `cancel after lock → ${c.status}`);
  const f = await refundDeliveryFee(v.id, b.o.id, "Wrong item");
  ok(f.fee_refunded_at || fiber().mode === "fiber", "delivery fee refund recorded");

  // 3. Delivery deadline passed → watcher cancels → buyer refunded
  const d3 = await lockedOrder(v.id, rider.id, "Handbag");
  updateOrder(d3.o.id, { delivery_deadline_at: Date.now() - 1000 });
  await watcherTick();
  ok(["expired", "refunded"].includes(getOrder(d3.o.id).status), `deadline passed → ${getOrder(d3.o.id).status}`);

  // 4. Fake screenshot: an order never paid shows "not paid"
  const e = createOrder(v.id, { itemName: "Wig", price: 8000, deliveryFee: 1000, buyerName: "K", buyerPhone: "08030000000", deliveryAddress: "Yaba" });
  ok((await verify(String(e.id))).result === "not_paid", "unpaid order: Verify says not paid");
  ok((await verify("999999")).found === false, "unknown order number: not found");

  const events = db().prepare("SELECT COUNT(*) n FROM events").get() as { n: number };
  console.log(`\n${fails === 0 ? "ALL PASSED" : `${fails} FAILED`} (${events.n} events logged)`);
  process.exit(fails ? 1 : 0);
})();
