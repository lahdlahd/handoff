import { Ctx, route } from "@/lib/http";
import { AppError, getOrder } from "@/lib/services/common";
import { demoVendor, vendorOrderView } from "@/lib/services/views";

// Read-only view of one demo-shop order for /demo. Buyer contact details are left out.
export const GET = route(async (_req: Request, ctx: Ctx<{ id: string }>) => {
  const v = demoVendor();
  const o = getOrder(Number((await ctx.params).id));
  if (!v || o.vendor_id !== v.id) throw new AppError("Order not found", 404);
  const view = vendorOrderView(o);
  return { ...view, buyer: { name: view.buyer.name.split(" ")[0], phone: "", address: "" }, checkoutLink: "", reports: [] };
});
