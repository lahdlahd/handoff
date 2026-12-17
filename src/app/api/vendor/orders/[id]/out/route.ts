import { Ctx, requireVendor, route } from "@/lib/http";
import { markOutForDelivery } from "@/lib/services/orders";
import { vendorOrderView } from "@/lib/services/views";

export const POST = route(async (_req: Request, ctx: Ctx<{ id: string }>) =>
  vendorOrderView(markOutForDelivery(await requireVendor(), Number((await ctx.params).id)))
);
