import { z } from "zod";
import { Ctx, requireVendor, route } from "@/lib/http";
import { assignRider } from "@/lib/services/orders";
import { vendorOrderView } from "@/lib/services/views";

const Body = z.object({ riderId: z.number().nullable() });

export const POST = route(async (req: Request, ctx: Ctx<{ id: string }>) => {
  const { riderId } = Body.parse(await req.json());
  return vendorOrderView(assignRider(await requireVendor(), Number((await ctx.params).id), riderId));
});
