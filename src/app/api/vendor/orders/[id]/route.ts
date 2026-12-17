import { Ctx, requireVendor, route } from "@/lib/http";
import { AppError, getOrder } from "@/lib/services/common";
import { refreshFee, refreshLock } from "@/lib/services/orders";
import { vendorOrderView } from "@/lib/services/views";

export const GET = route(async (_req: Request, ctx: Ctx<{ id: string }>) => {
  const vendorId = await requireVendor();
  let o = getOrder(Number((await ctx.params).id));
  if (o.vendor_id !== vendorId) throw new AppError("Order not found", 404);
  o = await refreshLock(await refreshFee(o)).catch(() => o);
  return vendorOrderView(o);
});
