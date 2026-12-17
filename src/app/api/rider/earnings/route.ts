import { requireRider, route } from "@/lib/http";
import { riderEarnings } from "@/lib/services/views";

export const GET = route(async () => riderEarnings(await requireRider()));
