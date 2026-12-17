import { Ctx, route } from "@/lib/http";
import { getOrderByPublicId } from "@/lib/services/common";
import { refreshFee, refreshLock } from "@/lib/services/orders";
import { buyerOrderView } from "@/lib/services/views";

// Buyer tracking page. Never returns the release code: it lives only on the buyer's device.
export const GET = route(async (_req: Request, ctx: Ctx<{ publicId: string }>) => {
  let o = getOrderByPublicId((await ctx.params).publicId);
  o = await refreshLock(await refreshFee(o)).catch(() => o);
  return buyerOrderView(o);
});
