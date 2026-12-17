import { z } from "zod";
import { config } from "@/lib/config";
import { fiber } from "@/lib/fiber";
import { requireVendor, route } from "@/lib/http";
import { updateVendorSettings } from "@/lib/services/accounts";
import { getVendor, VendorRow } from "@/lib/services/common";
import { nodeView } from "@/lib/services/views";

const view = async (v: VendorRow) => ({
  profile: { name: v.name, phone: v.phone, logoUrl: v.logo_url, pickupAddress: v.pickup_address },
  defaults: { deliveryFee: v.default_delivery_fee, riderFee: v.rider_fee },
  lock: { deliveryDeadlineHours: config.deliveryDeadlineMs / 3_600_000, refundMode: config.refundMode },
  node: nodeView(await fiber().status()),
  sharedNode: true, // this build: every vendor uses one testnet node
});

export const GET = route(async () => view(getVendor(await requireVendor())));

const Body = z.object({
  name: z.string().optional(),
  logoUrl: z.string().nullable().optional(),
  pickupAddress: z.string().nullable().optional(),
  defaultDeliveryFee: z.number().min(0).optional(),
  riderFee: z.number().min(0).optional(),
});

export const PATCH = route(async (req: Request) => view(updateVendorSettings(await requireVendor(), Body.parse(await req.json()))));
