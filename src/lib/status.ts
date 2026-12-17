// One label and one colour per order status, used everywhere (badges, timeline dots, filters).
// Shared by server and browser.

export type StatusKey =
  | "awaiting_payment"
  | "locked"
  | "out_for_delivery"
  | "settling"
  | "paid"
  | "refunding"
  | "refunded"
  | "expired"
  | "cancelled";

export const STATUS: Record<StatusKey, { label: string; tone: "amber" | "blue" | "indigo" | "emerald" | "steel" }> = {
  awaiting_payment: { label: "Awaiting payment", tone: "amber" },
  locked: { label: "Locked", tone: "blue" },
  out_for_delivery: { label: "Out for delivery", tone: "indigo" },
  settling: { label: "Code scanned", tone: "indigo" },
  paid: { label: "Paid", tone: "emerald" },
  refunding: { label: "Refund pending", tone: "steel" },
  refunded: { label: "Refunded", tone: "steel" },
  expired: { label: "Expired", tone: "steel" },
  cancelled: { label: "Cancelled", tone: "steel" },
};

/** Filter tabs on the Orders page. */
export const STATUS_FILTERS: { key: string; label: string; statuses: StatusKey[] }[] = [
  { key: "all", label: "All", statuses: [] },
  { key: "awaiting", label: "Awaiting payment", statuses: ["awaiting_payment"] },
  { key: "locked", label: "Locked", statuses: ["locked"] },
  { key: "out", label: "Out for delivery", statuses: ["out_for_delivery", "settling"] },
  { key: "paid", label: "Paid", statuses: ["paid"] },
  { key: "refunded", label: "Refunded/Expired", statuses: ["refunding", "refunded", "expired"] },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
];
