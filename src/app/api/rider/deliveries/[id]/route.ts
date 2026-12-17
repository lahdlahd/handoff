import { Ctx, requireRider, route } from "@/lib/http";
import { AppError, getOrder } from "@/lib/services/common";
import { riderDeliveryView } from "@/lib/services/views";

export const GET = route(async (_req: Request, ctx: Ctx<{ id: string }>) => {
  const riderId = await requireRider();
  const o = getOrder(Number((await ctx.params).id));
  if (o.rider_id !== riderId) throw new AppError("Delivery not found", 404);
  return riderDeliveryView(o);
});
