import { z } from "zod";
import { Ctx, route } from "@/lib/http";
import { getOrderByPublicId } from "@/lib/services/common";
import { demoPay, getHoldInvoice } from "@/lib/services/orders";
import { buyerOrderView } from "@/lib/services/views";

// Step 2: lock the price. The browser sends ONLY the sha256 hash of its secret.
const Body = z.object({
  paymentHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/, "Invalid payment hash"),
  pay: z.boolean().default(true),
});

export const POST = route(async (req: Request, ctx: Ctx<{ publicId: string }>) => {
  const { publicId } = await ctx.params;
  const { paymentHash, pay } = Body.parse(await req.json());
  const inv = await getHoldInvoice(publicId, paymentHash);
  if (pay) await demoPay(publicId, "lock");
  const o = getOrderByPublicId(publicId);
  return { invoice: inv.invoice, locked: !!o.locked_at, order: buyerOrderView(o) };
});
