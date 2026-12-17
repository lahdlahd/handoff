import { z } from "zod";
import { Ctx, route } from "@/lib/http";
import { getOrderByPublicId } from "@/lib/services/common";
import { demoPay, getFeeInvoice } from "@/lib/services/orders";
import { buyerOrderView } from "@/lib/services/views";

// Step 1: the delivery fee (a normal payment to the vendor).
// pay=true pays it from the demo wallet (server-side buyer node).
const Body = z.object({ pay: z.boolean().default(true) });

export const POST = route(async (req: Request, ctx: Ctx<{ publicId: string }>) => {
  const { publicId } = await ctx.params;
  const { pay } = Body.parse(await req.json().catch(() => ({})));
  const inv = await getFeeInvoice(publicId);
  if (pay && !inv.paid) await demoPay(publicId, "fee");
  const o = getOrderByPublicId(publicId);
  return { invoice: inv.invoice, paid: !!o.fee_paid_at, order: buyerOrderView(o) };
});
