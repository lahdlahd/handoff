import { requireVendor, route } from "@/lib/http";
import { money, moneyCsv } from "@/lib/services/views";

export const GET = route(async () => {
  const m = await money(await requireVendor());
  return new Response(moneyCsv(m.payments), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="handoff-payments.csv"` },
  });
});
