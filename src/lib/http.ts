import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { FiberError } from "./fiber";
import { readSession } from "./services/accounts";
import { AppError } from "./services/common";
import { startWatcher } from "./services/watcher";

export const SESSION_COOKIE = "handoff_session";

const json = (data: unknown, status = 200) =>
  new NextResponse(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Wraps a route: starts the watcher, turns errors into plain-words JSON. */
export function route<A extends unknown[]>(fn: (...a: A) => Promise<unknown> | unknown) {
  return async (...a: A) => {
    startWatcher();
    try {
      const out = await fn(...a);
      if (out instanceof Response) return out;
      return json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof AppError) return json({ error: e.message }, e.status);
      if (e instanceof ZodError) return json({ error: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);
      if (e instanceof FiberError) return json({ error: `Payment node: ${e.message}`, node: true }, 502);
      console.error(e);
      return json({ error: "Something went wrong. Try again." }, 500);
    }
  };
}

export async function session() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return readSession(token);
}

export async function requireVendor(): Promise<number> {
  const s = await session();
  if (!s || s.role !== "vendor") throw new AppError("Sign in as a vendor", 401);
  return s.subject_id;
}

export async function requireRider(): Promise<number> {
  const s = await session();
  if (!s || s.role !== "rider") throw new AppError("Open your invite link to sign in as a rider", 401);
  return s.subject_id;
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === "production" });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export type Ctx<P> = { params: Promise<P> };
