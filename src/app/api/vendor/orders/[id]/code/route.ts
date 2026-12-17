import { z } from "zod";
import { Ctx, requireVendor, route } from "@/lib/http";
import { AppError, getOrder } from "@/lib/services/common";
import { releaseWithCode } from "@/lib/services/orders";
import { vendorOrderView } from "@/lib/services/views";

// Fallback: the vendor types the buyer's text code when the rider's scan fails.
const Body = z.object({ code: z.string().min(1, "Enter the buyer's code") });

export const POST = route(async (req: Request, ctx: Ctx<{ id: string }>) => {
  const vendorId = await requireVendor();
  const id = Number((await ctx.params).id);
  if (getOrder(id).vendor_id !== vendorId) throw new AppError("Order not found", 404);
  const r = await releaseWithCode(id, Body.parse(await req.json()).code, "vendor");
  return { valid: r.valid, status: r.status, order: vendorOrderView(r.order) };
});
