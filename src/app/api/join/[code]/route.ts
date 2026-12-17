import { z } from "zod";
import { Ctx, route, setSessionCookie } from "@/lib/http";
import { createSession, inviteInfo, joinAsRider } from "@/lib/services/accounts";

export const GET = route(async (_req: Request, ctx: Ctx<{ code: string }>) => {
  const { rider, vendor } = inviteInfo((await ctx.params).code);
  return { vendor: { name: vendor.name }, rider: { name: rider.name, joined: !!rider.joined_at } };
});

const Body = z.object({ name: z.string(), phone: z.string(), nodePubkey: z.string().optional() });

export const POST = route(async (req: Request, ctx: Ctx<{ code: string }>) => {
  const r = joinAsRider((await ctx.params).code, Body.parse(await req.json()));
  await setSessionCookie(createSession("rider", r.id));
  return { rider: { id: r.id, name: r.name }, redirect: "/rider" };
});
