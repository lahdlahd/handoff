import { z } from "zod";
import { requireVendor, route } from "@/lib/http";
import { checkoutLink, createOrder } from "@/lib/services/orders";
import { listOrders, vendorOrderView } from "@/lib/services/views";

export const GET = route(async (req: Request) => {
  const u = new URL(req.url).searchParams;
  return listOrders(await requireVendor(), u.get("filter") ?? "all", u.get("q") ?? "");
});

const Body = z.object({
  itemName: z.string(),
  itemPhoto: z.string().nullish(),
  price: z.number(),
  deliveryFee: z.number(),
  buyerName: z.string().min(1, "Add the buyer's name"),
  buyerPhone: z.string().min(7, "Add the buyer's phone"),
  deliveryAddress: z.string().min(3, "Add the delivery address"),
  note: z.string().nullish(),
});

export const POST = route(async (req: Request) => {
  const o = createOrder(await requireVendor(), Body.parse(await req.json()));
  return { order: vendorOrderView(o), link: checkoutLink(o) };
});
