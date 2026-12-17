// All runtime settings in one place. Every value can be set with an environment variable.

const num = (v: string | undefined, d: number) => (v === undefined || v === "" ? d : Number(v));
const HOUR = 3_600_000;

export const config = {
  /** "mock" runs without Fiber nodes; "fiber" calls real nodes over JSON-RPC. */
  fiberMode: (process.env.FIBER_MODE ?? "mock") as "mock" | "fiber",
  vendorRpc: process.env.VENDOR_RPC ?? "http://127.0.0.1:8247",
  hubRpc: process.env.HUB_RPC ?? "http://127.0.0.1:8237",
  /** Server-side buyer node (fallback when the browser wallet isn't used). */
  buyerRpc: process.env.BUYER_RPC ?? "http://127.0.0.1:8227",
  currency: process.env.FIBER_CURRENCY ?? "Fibt",

  /** Fixed demo rate: how many naira one unit (1 CKB or 1 RUSD) is shown as. */
  nairaPerUnit: num(process.env.NAIRA_PER_UNIT, 1500),
  unitName: process.env.UNIT_NAME ?? "CKB",
  /** Shannons per unit (CKB has 8 decimals). */
  baseUnitsPerUnit: num(process.env.BASE_UNITS_PER_UNIT, 100_000_000),

  /** Invoice expiry = time the buyer has to pay. It never refunds anything. */
  invoiceExpirySec: num(process.env.INVOICE_EXPIRY_SEC, 3600),
  /** final_expiry_delta for hold invoices (ms). Fiber minimum is 16 h. */
  finalExpiryDeltaMs: num(process.env.FINAL_EXPIRY_DELTA_MS, 16 * HOUR),
  /** Extra lock time added by each hop before the vendor (default tlc_expiry_delta is 4 h). */
  hopDeltaMs: num(process.env.HOP_DELTA_MS, 4 * HOUR),
  hops: num(process.env.HOPS, 1),
  /**
   * Cap on the whole lock, set by the buyer's send_payment (tlc_expiry_limit).
   * Without final_tlc_expiry_delta + this cap, our node locked for ~100 h (14 Dec 2026).
   * Vendor end = finalExpiryDeltaMs (16 h, Fiber's minimum); each hop adds its channel delta (4 h at our hub).
   */
  tlcExpiryLimitMs: num(process.env.TLC_EXPIRY_LIMIT_MS, 24 * HOUR),
  /**
   * Measured time from lock to the buyer's money being back (test 5).
   * 0 = not measured yet: screens say the time is being measured instead of promising one.
   */
  measuredRefundMs: num(process.env.MEASURED_REFUND_MS, 0),

  /**
   * "cancel" = the vendor node cancels a locked payment and the buyer is refunded in seconds
   * (day-1 test 2, 13 Dec 2026). "expiry" = refunds only when the lock runs out.
   */
  refundMode: (process.env.REFUND_MODE ?? "cancel") as "expiry" | "cancel",
  /** Delivery deadline after locking. Not paid by then → the backend cancels and the buyer is refunded. */
  deliveryDeadlineMs: num(process.env.DELIVERY_DEADLINE_MS, 12 * HOUR),
  /** The deadline always stays at least this far before the vendor-side lock end. */
  deadlineMarginMs: num(process.env.DEADLINE_MARGIN_MS, 2 * HOUR),
  /** Demo: where rider payouts and delivery-fee refunds are sent (keysend), when a rider has no wallet of their own. */
  demoRiderPubkey: process.env.DEMO_RIDER_PUBKEY ?? process.env.HUB_PUBKEY ?? "",
  /** If > 0, the backend cancels a held payment this long before the vendor-side lock expiry (avoids force-close). */
  preExpiryCancelMs: num(process.env.PRE_EXPIRY_CANCEL_MS, 0),

  expiringSoonMs: 2 * HOUR,
  watcherIntervalMs: num(process.env.WATCHER_INTERVAL_MS, 10_000),

  demoMode: process.env.DEMO_MODE === "true",
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  dbPath: process.env.DB_PATH ?? "data/handoff.db",
  explorerUrl: process.env.CKB_EXPLORER_URL ?? "https://testnet.explorer.nervos.org",

  /** Mock only: whether cancel works on a Received invoice (simulates test 2's answer). */
  mockCancelReceived: process.env.MOCK_CANCEL_RECEIVED !== "false",
};

export const HOUR_MS = HOUR;
