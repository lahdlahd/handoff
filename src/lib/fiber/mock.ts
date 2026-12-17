import crypto from "node:crypto";
import { config } from "../config";
import { db, now } from "../db";
import { FiberClient, FiberError, InvoiceStatus, NodeStatus } from "./types";

// A stand-in for the vendor, hub and buyer nodes, so the app runs without Fiber.
// It follows the documented rules: a hold invoice settles only with a preimage whose
// sha256 matches, and cancel only works on an Open invoice (unless MOCK_CANCEL_RECEIVED=true).

const MOCK_PUBKEY = "02" + "ad".repeat(32);
const sha256 = (hexStr: string) => "0x" + crypto.createHash("sha256").update(Buffer.from(hexStr.replace(/^0x/, ""), "hex")).digest("hex");

type Row = {
  payment_hash: string;
  invoice: string;
  amount: string;
  is_hold: number;
  preimage: string | null;
  status: InvoiceStatus;
  expires_at: number;
  final_expiry_delta: number;
  received_at: number | null;
};

function load(hash: string): Row {
  const r = db().prepare("SELECT * FROM mock_invoices WHERE payment_hash = ?").get(hash.toLowerCase()) as Row | undefined;
  if (!r) throw new FiberError("invoice not found");
  return tick(r);
}

/** Apply time-based changes: unpaid invoices expire; held payments are released at lock expiry. */
function tick(r: Row): Row {
  let status = r.status;
  if (status === "Open" && now() > r.expires_at) status = "Expired";
  if (status === "Received" && r.is_hold && r.received_at && now() > r.received_at + r.final_expiry_delta) status = "Cancelled";
  if (status !== r.status) {
    db().prepare("UPDATE mock_invoices SET status = ? WHERE payment_hash = ?").run(status, r.payment_hash);
    r.status = status;
  }
  return r;
}

export function mockFiberClient(): FiberClient {
  return {
    mode: "mock",

    async status(): Promise<NodeStatus> {
      const cap = BigInt(2000) * BigInt(config.baseUnitsPerUnit);
      return {
        online: true,
        pubkey: MOCK_PUBKEY,
        nodeName: "mock-vendor-node",
        channelCount: 1,
        localBalance: cap / 2n,
        capacity: cap,
        channels: [{ channelId: "0xmockchannel", peer: "02" + "b0".repeat(32), state: "ChannelReady (mock)", localBalance: cap / 2n, remoteBalance: cap / 2n }],
      };
    },

    async newInvoice(a) {
      const preimage = a.paymentHash ? null : "0x" + crypto.randomBytes(32).toString("hex");
      const hash = (a.paymentHash ?? sha256(preimage!)).toLowerCase();
      const invoice = "fibt" + crypto.randomBytes(24).toString("hex") + "mock";
      db()
        .prepare(
          `INSERT INTO mock_invoices (payment_hash, invoice, amount, is_hold, preimage, status, expires_at, final_expiry_delta, created_at)
           VALUES (?, ?, ?, ?, ?, 'Open', ?, ?, ?)`
        )
        .run(hash, invoice, a.amount.toString(), a.paymentHash ? 1 : 0, preimage, now() + a.expirySec * 1000, a.finalExpiryDeltaMs ?? config.finalExpiryDeltaMs, now());
      return { invoice, paymentHash: hash };
    },

    async getInvoiceStatus(hash) {
      return load(hash).status;
    },

    async settleInvoice(hash, preimage) {
      const r = load(hash);
      if (r.status !== "Received") throw new FiberError(`invoice is ${r.status}, not Received`);
      if (sha256(preimage) !== r.payment_hash) throw new FiberError("preimage does not match payment hash");
      db().prepare("UPDATE mock_invoices SET status = 'Paid', preimage = ? WHERE payment_hash = ?").run(preimage, r.payment_hash);
    },

    async cancelInvoice(hash) {
      const r = load(hash);
      const allowed = r.status === "Open" || (r.status === "Received" && config.mockCancelReceived);
      if (!allowed) throw new FiberError(`only Open invoices can be cancelled (invoice is ${r.status})`);
      db().prepare("UPDATE mock_invoices SET status = 'Cancelled' WHERE payment_hash = ?").run(r.payment_hash);
      return "Cancelled";
    },

    async buyerLockExpiry() {
      return undefined;
    },

    async heldLockExpiry() {
      return undefined; // real nodes may expose it; the mock uses the configured estimate
    },

    async payFromVendor() {
      return { paymentHash: "0x" + crypto.randomBytes(32).toString("hex"), status: "Success" };
    },

    async buyerPay(invoice) {
      const r = db().prepare("SELECT * FROM mock_invoices WHERE invoice = ?").get(invoice) as Row | undefined;
      if (!r) return { paymentHash: "", status: "Failed", error: "invoice not found" };
      const cur = tick(r);
      if (cur.status !== "Open") return { paymentHash: cur.payment_hash, status: "Failed", error: `invoice is ${cur.status}` };
      if (cur.is_hold) {
        db().prepare("UPDATE mock_invoices SET status = 'Received', received_at = ? WHERE payment_hash = ?").run(now(), cur.payment_hash);
        return { paymentHash: cur.payment_hash, status: "Inflight" };
      }
      db().prepare("UPDATE mock_invoices SET status = 'Paid', received_at = ? WHERE payment_hash = ?").run(now(), cur.payment_hash);
      return { paymentHash: cur.payment_hash, status: "Success" };
    },

    async buyerBalance() {
      return BigInt(Math.round((50_000 / config.nairaPerUnit) * config.baseUnitsPerUnit));
    },
  };
}
