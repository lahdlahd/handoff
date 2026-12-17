// The one interface the app uses to talk to Fiber. Real nodes and the mock both implement it.

export type InvoiceStatus = "Open" | "Received" | "Paid" | "Cancelled" | "Expired";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export interface NewInvoiceArgs {
  /** Amount in base units (shannons for CKB). */
  amount: bigint;
  description: string;
  /** Set for a hold invoice (sha256 hash from the buyer's browser, 0x-hex). */
  paymentHash?: string;
  expirySec: number;
  /** Only for hold invoices. */
  finalExpiryDeltaMs?: number;
}

export interface NodeStatus {
  online: boolean;
  pubkey?: string;
  nodeName?: string;
  channelCount?: number;
  /** Sum of local balances of ready channels, base units. */
  localBalance?: bigint;
  /** Sum of channel capacities, base units. */
  capacity?: bigint;
  channels?: { channelId: string; peer: string; state: string; localBalance: bigint; remoteBalance: bigint; fundingTx?: string }[];
  error?: string;
}

export interface FiberClient {
  mode: "mock" | "fiber";
  status(): Promise<NodeStatus>;
  newInvoice(a: NewInvoiceArgs): Promise<{ invoice: string; paymentHash: string }>;
  getInvoiceStatus(paymentHash: string): Promise<InvoiceStatus>;
  settleInvoice(paymentHash: string, preimage: string): Promise<void>;
  cancelInvoice(paymentHash: string): Promise<InvoiceStatus>;
  /**
   * Best effort: when the locked payment on the vendor's channel expires (ms epoch),
   * read from the node. Undefined if the node doesn't expose it.
   */
  heldLockExpiry(paymentHash: string): Promise<number | undefined>;
  /** When the buyer's own end of the lock runs out (read from the buyer node's channel). */
  buyerLockExpiry(paymentHash: string): Promise<number | undefined>;
  /** Pay out from the vendor node (rider fee, delivery-fee refund). */
  payFromVendor(a: { invoice?: string; targetPubkey?: string; amount?: bigint }): Promise<{ paymentHash: string; status: PaymentStatus }>;
  /** Server-side buyer node (demo wallet / fallback for the browser wallet). */
  buyerPay(invoice: string): Promise<{ paymentHash: string; status: PaymentStatus; error?: string }>;
  buyerBalance(): Promise<bigint | undefined>;
}

export class FiberError extends Error {
  constructor(message: string, public readonly code?: number) {
    super(message);
  }
}
