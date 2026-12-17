import { requireRider, route } from "@/lib/http";
import { riderDeliveries } from "@/lib/services/views";

// Includes each order's payment hash, so the app can check codes offline.
export const GET = route(async () => ({ deliveries: riderDeliveries(await requireRider()) }));
