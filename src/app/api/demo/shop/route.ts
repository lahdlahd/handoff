import { route } from "@/lib/http";
import { AppError } from "@/lib/services/common";
import { dashboard, demoVendor, listOrders, money } from "@/lib/services/views";

// Read-only view of the demo shop for /demo. No actions.
export const GET = route(async () => {
  const v = demoVendor();
  if (!v) throw new AppError("No demo shop yet", 404);
  const m = await money(v.id);
  return { dashboard: dashboard(v.id), orders: listOrders(v.id).orders, money: { tiles: m.tiles, payments: m.payments.slice(0, 50), node: m.node, rate: m.rate } };
});
