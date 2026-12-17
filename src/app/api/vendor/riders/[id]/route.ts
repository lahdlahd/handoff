import { Ctx, requireVendor, route } from "@/lib/http";
import { removeRider } from "@/lib/services/accounts";

export const DELETE = route(async (_req: Request, ctx: Ctx<{ id: string }>) => {
  removeRider(await requireVendor(), Number((await ctx.params).id));
  return { ok: true };
});
