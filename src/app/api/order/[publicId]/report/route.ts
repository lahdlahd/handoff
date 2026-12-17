import { z } from "zod";
import { Ctx, route } from "@/lib/http";
import { reportProblem } from "@/lib/services/orders";

const Body = z.object({ kind: z.enum(["wrong_item", "damaged", "not_delivered", "other"]), message: z.string().max(500).optional() });

export const POST = route(async (req: Request, ctx: Ctx<{ publicId: string }>) => {
  const { kind, message } = Body.parse(await req.json());
  reportProblem((await ctx.params).publicId, kind, message);
  return { ok: true };
});
