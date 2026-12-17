import { z } from "zod";
import { Ctx, requireVendor, route } from "@/lib/http";
import { cancelOrder } from "@/lib/services/orders";
import { vendorOrderView } from "@/lib/services/views";

const Body = z.object({ reason: z.string().min(1, "Give a reason") });

export const POST = route(async (req: Request, ctx: Ctx<{ id: string }>) => {
  const { reason } = Body.parse(await req.json());
  return vendorOrderView(await cancelOrder(await requireVendor(), Number((await ctx.params).id), reason));
});
