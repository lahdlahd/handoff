import { requireVendor, route } from "@/lib/http";
import { dashboard } from "@/lib/services/views";

export const GET = route(async () => dashboard(await requireVendor()));
