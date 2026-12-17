import { z } from "zod";
import { Ctx, requireVendor, route } from "@/lib/http";
import { refundDeliveryFee } from "@/lib/services/orders";
import { vendorOrderView } from "@/lib/services/views";

// Vendor at fault (wrong, damaged or undelivered item): delivery fee back to the buyer.
const Body = z.object({ reason: z.string().optional() });

export const POST = route(async (req: Request, ctx: Ctx<{ id: string }>) => {
  const { reason } = Body.parse(await req.json().catch(() => ({})));
  return vendorOrderView(await refundDeliveryFee(await requireVendor(), Number((await ctx.params).id), reason));
});
