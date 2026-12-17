import { z } from "zod";
import { Ctx, requireRider, route } from "@/lib/http";
import { AppError, getOrder } from "@/lib/services/common";
import { releaseWithCode } from "@/lib/services/orders";
import { riderDeliveryView } from "@/lib/services/views";

// Sent after the app's offline check passed. Safe to retry: a paid order just returns "paid".
const Body = z.object({ code: z.string().min(1) });

export const POST = route(async (req: Request, ctx: Ctx<{ id: string }>) => {
  const riderId = await requireRider();
  const id = Number((await ctx.params).id);
  if (getOrder(id).rider_id !== riderId) throw new AppError("Delivery not found", 404);
  const r = await releaseWithCode(id, Body.parse(await req.json()).code, "rider");
  return { valid: r.valid, status: r.status, delivery: riderDeliveryView(r.order) };
});
