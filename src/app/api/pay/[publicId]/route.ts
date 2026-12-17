import { config } from "@/lib/config";
import { fiber, toNaira } from "@/lib/fiber";
import { Ctx, route } from "@/lib/http";
import { getOrderByPublicId } from "@/lib/services/common";
import { refreshFee, refreshLock } from "@/lib/services/orders";
import { buyerOrderView } from "@/lib/services/views";

// Buyer checkout (no account): the order, and the demo wallet's testnet balance.
export const GET = route(async (_req: Request, ctx: Ctx<{ publicId: string }>) => {
  let o = getOrderByPublicId((await ctx.params).publicId);
  o = await refreshLock(await refreshFee(o)).catch(() => o);
  const bal = await fiber().buyerBalance();
  return {
    order: buyerOrderView(o),
    wallet: { kind: "demo", balance: bal !== undefined ? toNaira(bal) : null, note: "Testnet balance. Naira top-up coming soon." },
    rate: { nairaPerUnit: config.nairaPerUnit, unit: config.unitName },
  };
});
