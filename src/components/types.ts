// Response shapes, taken straight from the server code so screens and API stay in step.
import type { buyerOrderView, dashboard, listOrders, money, riderDeliveryView, ridersList, riderEarnings, vendorOrderView, verify, demoTestRuns } from "@/lib/services/views";

export type VendorOrder = ReturnType<typeof vendorOrderView>;
export type BuyerOrder = ReturnType<typeof buyerOrderView>;
export type RiderDelivery = ReturnType<typeof riderDeliveryView>;
export type Dashboard = ReturnType<typeof dashboard>;
export type OrderList = ReturnType<typeof listOrders>;
export type OrderListItem = OrderList["orders"][number];
export type Money = Awaited<ReturnType<typeof money>>;
export type RiderListItem = ReturnType<typeof ridersList>[number];
export type Earnings = ReturnType<typeof riderEarnings>;
export type VerifyResult = Awaited<ReturnType<typeof verify>>;
export type TestRuns = NonNullable<Awaited<ReturnType<typeof demoTestRuns>>>;
