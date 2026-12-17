import { cookies } from "next/headers";
import { clearSessionCookie, route, SESSION_COOKIE } from "@/lib/http";
import { endSession } from "@/lib/services/accounts";

export const POST = route(async () => {
  endSession((await cookies()).get(SESSION_COOKIE)?.value);
  await clearSessionCookie();
  return { ok: true };
});
