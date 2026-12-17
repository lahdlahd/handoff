import { z } from "zod";
import { route, setSessionCookie } from "@/lib/http";
import { createSession, login } from "@/lib/services/accounts";

const Body = z.object({ phone: z.string(), password: z.string() });

export const POST = route(async (req: Request) => {
  const v = login(Body.parse(await req.json()));
  await setSessionCookie(createSession("vendor", v.id));
  return { vendor: { id: v.id, name: v.name } };
});
