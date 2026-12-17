import { route } from "@/lib/http";
import { demoTestRuns } from "@/lib/services/views";

// "Our test runs" on the landing page: real orders of the demo shop.
export const GET = route(async () => (await demoTestRuns()) ?? { stats: null, orders: [], node: null });
