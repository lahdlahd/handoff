import { config } from "@/lib/config";
import { route, session } from "@/lib/http";
import { getRider } from "@/lib/services/accounts";
import { getVendor } from "@/lib/services/common";

export const GET = route(async () => {
  const s = await session();
  const base = { demoMode: config.demoMode };
  if (!s) return { ...base, role: null };
  if (s.role === "vendor") {
    const v = getVendor(s.subject_id);
    return { ...base, role: "vendor", vendor: { id: v.id, name: v.name, phone: v.phone, isDemo: !!v.is_demo } };
  }
  const r = getRider(s.subject_id);
  return { ...base, role: "rider", rider: { id: r.id, name: r.name, vendorName: getVendor(r.vendor_id).name } };
});
