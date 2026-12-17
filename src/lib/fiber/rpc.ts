import { config } from "../config";
import { FiberClient, FiberError, InvoiceStatus, NewInvoiceArgs, NodeStatus, PaymentStatus } from "./types";

// Fiber JSON-RPC (see crates/fiber-lib/src/rpc/README.md). Numbers are sent as 0x-hex strings.

const hex = (n: bigint | number) => "0x" + BigInt(n).toString(16);
const big = (v: unknown): bigint => {
  if (typeof v === "string") return BigInt(v);
  if (typeof v === "number") return BigInt(v);
  return 0n;
};

let rpcId = 0;
async function call<T>(url: string, method: string, params: Record<string, unknown> = {}, timeoutMs = 15_000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params: [params] }),
      signal: ctrl.signal,
    });
    const body = (await res.json()) as { result?: T; error?: { code: number; message: string } };
    if (body.error) throw new FiberError(`${method}: ${body.error.message}`, body.error.code);
    return body.result as T;
  } catch (e) {
    if (e instanceof FiberError) throw e;
    throw new FiberError(`${method}: node unreachable (${(e as Error).message})`);
  } finally {
    clearTimeout(t);
  }
}

type RawChannel = {
  channel_id: string;
  pubkey?: string;
  peer_id?: string;
  state?: { state_name?: string } | string;
  local_balance?: string;
  remote_balance?: string;
  channel_outpoint?: string;
  [k: string]: unknown;
};

const stateName = (c: RawChannel) => (typeof c.state === "string" ? c.state : c.state?.state_name ?? "UNKNOWN");
const isReady = (c: RawChannel) => /ready/i.test(stateName(c));

/** Look through a channel object for a pending TLC with this payment hash and read its expiry. */
function findTlcExpiry(obj: unknown, paymentHash: string, depth = 0): number | undefined {
  if (!obj || typeof obj !== "object" || depth > 4) return undefined;
  if (Array.isArray(obj)) {
    for (const x of obj) {
      const r = findTlcExpiry(x, paymentHash, depth + 1);
      if (r !== undefined) return r;
    }
    return undefined;
  }
  const o = obj as Record<string, unknown>;
  if (typeof o.payment_hash === "string" && o.payment_hash.toLowerCase() === paymentHash.toLowerCase() && o.expiry !== undefined) {
    return Number(big(o.expiry));
  }
  for (const v of Object.values(o)) {
    const r = findTlcExpiry(v, paymentHash, depth + 1);
    if (r !== undefined) return r;
  }
  return undefined;
}

export function rpcFiberClient(): FiberClient {
  const v = config.vendorRpc;
  const b = config.buyerRpc;

  return {
    mode: "fiber",

    async status(): Promise<NodeStatus> {
      try {
        const info = await call<{ pubkey: string; node_name?: string; channel_count?: string }>(v, "node_info", {}, 5000);
        const { channels } = await call<{ channels: RawChannel[] }>(v, "list_channels", {}, 5000);
        const ready = channels.filter(isReady);
        return {
          online: true,
          pubkey: info.pubkey,
          nodeName: info.node_name,
          channelCount: ready.length,
          localBalance: ready.reduce((s, c) => s + big(c.local_balance), 0n),
          capacity: ready.reduce((s, c) => s + big(c.local_balance) + big(c.remote_balance), 0n),
          channels: channels.map((c) => ({
            channelId: c.channel_id,
            peer: c.pubkey ?? c.peer_id ?? "",
            state: stateName(c),
            localBalance: big(c.local_balance),
            remoteBalance: big(c.remote_balance),
            // channel_outpoint = funding tx hash (32 bytes) + output index
            fundingTx: typeof c.channel_outpoint === "string" ? c.channel_outpoint.slice(0, 66) : undefined,
          })),
        };
      } catch (e) {
        return { online: false, error: (e as Error).message };
      }
    },

    async newInvoice(a: NewInvoiceArgs) {
      const params: Record<string, unknown> = {
        amount: hex(a.amount),
        currency: config.currency,
        description: a.description,
        expiry: hex(a.expirySec),
        hash_algorithm: "sha256",
      };
      if (a.paymentHash) {
        params.payment_hash = a.paymentHash;
        params.final_expiry_delta = hex(a.finalExpiryDeltaMs ?? config.finalExpiryDeltaMs);
      }
      const r = await call<{ invoice_address: string; invoice: { data?: { payment_hash?: string } } }>(v, "new_invoice", params);
      const paymentHash = a.paymentHash ?? r.invoice?.data?.payment_hash;
      if (!paymentHash) throw new FiberError("new_invoice: no payment hash in response");
      return { invoice: r.invoice_address, paymentHash };
    },

    async getInvoiceStatus(paymentHash) {
      const r = await call<{ status: InvoiceStatus }>(v, "get_invoice", { payment_hash: paymentHash });
      return r.status;
    },

    async settleInvoice(paymentHash, preimage) {
      await call(v, "settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
    },

    async cancelInvoice(paymentHash) {
      const r = await call<{ status: InvoiceStatus }>(v, "cancel_invoice", { payment_hash: paymentHash });
      return r.status;
    },

    async heldLockExpiry(paymentHash) {
      try {
        const { channels } = await call<{ channels: RawChannel[] }>(v, "list_channels", {});
        return findTlcExpiry(channels, paymentHash);
      } catch {
        return undefined;
      }
    },

    async buyerLockExpiry(paymentHash) {
      try {
        const { channels } = await call<{ channels: RawChannel[] }>(b, "list_channels", {});
        return findTlcExpiry(channels, paymentHash);
      } catch {
        return undefined;
      }
    },

    async payFromVendor(a) {
      const params: Record<string, unknown> = {};
      if (a.invoice) params.invoice = a.invoice;
      if (a.targetPubkey) {
        params.target_pubkey = a.targetPubkey;
        params.keysend = true;
      }
      if (a.amount !== undefined) params.amount = hex(a.amount);
      const r = await call<{ payment_hash: string; status: PaymentStatus }>(v, "send_payment", params);
      return { paymentHash: r.payment_hash, status: r.status };
    },

    async buyerPay(invoice) {
      // Ask for the shortest lock Fiber allows: 16 h at the vendor, capped for the whole route.
      const r = await call<{ payment_hash: string; status: PaymentStatus; failed_error?: string }>(b, "send_payment", {
        invoice,
        final_tlc_expiry_delta: hex(config.finalExpiryDeltaMs),
        tlc_expiry_limit: hex(config.tlcExpiryLimitMs),
      });
      return { paymentHash: r.payment_hash, status: r.status, error: r.failed_error };
    },

    async buyerBalance() {
      try {
        const { channels } = await call<{ channels: RawChannel[] }>(b, "list_channels", {}, 5000);
        return channels.filter(isReady).reduce((s, c) => s + big(c.local_balance), 0n);
      } catch {
        return undefined;
      }
    },
  };
}
