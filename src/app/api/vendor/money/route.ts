import { requireVendor, route } from "@/lib/http";
import { money } from "@/lib/services/views";

export const GET = route(async () => money(await requireVendor()));
