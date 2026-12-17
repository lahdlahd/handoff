import { z } from "zod";
import { config } from "@/lib/config";
import { db } from "@/lib/db";
import { route, setSessionCookie } from "@/lib/http";
import { createSession } from "@/lib/services/accounts";
import { AppError } from "@/lib/services/common";
import { createOrder, checkoutLink } from "@/lib/services/orders";
import { demoVendor } from "@/lib/services/views";

// Demo mode only: "View as Vendor · Rider · Buyer" without three accounts.
const Body = z.object({ role: z.enum(["vendor", "rider", "buyer"]) });

export const POST = route(async (req: Request) => {
  if (!config.demoMode) throw new AppError("Demo mode is off", 404);
  const { role } = Body.parse(await req.json());
  const v = demoVendor();
  if (!v) throw new AppError("No demo shop yet. Run: npm run seed", 500);

  if (role === "vendor") {
    await setSessionCookie(createSession("vendor", v.id));
    return { redirect: "/vendor" };
  }
  if (role === "rider") {
    const r = db().prepare("SELECT id FROM riders WHERE vendor_id = ? AND removed_at IS NULL ORDER BY id LIMIT 1").get(v.id) as { id: number } | undefined;
    if (!r) throw new AppError("The demo shop has no rider. Run: npm run seed", 500);
    await setSessionCookie(createSession("rider", r.id));
    return { redirect: "/rider" };
  }
  // Buyer: open the newest unpaid demo order, or make one.
  let o = db().prepare("SELECT public_id FROM orders WHERE vendor_id = ? AND status = 'awaiting_payment' ORDER BY id DESC LIMIT 1").get(v.id) as { public_id: string } | undefined;
  if (!o) {
    const made = createOrder(v.id, {
      itemName: "Ankara gown",
      price: 15000,
      deliveryFee: v.default_delivery_fee,
      buyerName: "Demo buyer",
      buyerPhone: "08030000000",
      deliveryAddress: "12 Allen Ave, Ikeja",
      note: "Demo order",
    });
    o = { public_id: made.public_id };
  }
  return { redirect: `/pay/${o.public_id}`, link: checkoutLink({ public_id: o.public_id } as never) };
});
