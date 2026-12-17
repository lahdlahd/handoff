import { z } from "zod";
import { config } from "@/lib/config";
import { requireVendor, route } from "@/lib/http";
import { inviteRider } from "@/lib/services/accounts";
import { ridersList } from "@/lib/services/views";

export const GET = route(async () => ({ riders: ridersList(await requireVendor()) }));

const Body = z.object({ name: z.string().optional() });

export const POST = route(async (req: Request) => {
  const r = inviteRider(await requireVendor(), Body.parse(await req.json().catch(() => ({}))).name);
  return { riderId: r.id, inviteLink: `${config.appUrl}/join/${r.invite_code}` };
});
