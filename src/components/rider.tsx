"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CircleHelp, Package, ScanLine, Wallet } from "lucide-react";
import { api, ApiError, store, useApi } from "./api";
import { Logo } from "./Logo";
import type { RiderDelivery } from "./types";
import { cx, LinkButton } from "./ui";

// Rider app: phone first, one hand, one main action. Works on a weak network:
// - deliveries (with each order's payment hash) are cached on the phone, so codes are checked offline;
// - a valid code waits in a queue on the phone and is sent to the vendor's node when the network is back.

const CACHE = "handoff:rider:deliveries";
const QUEUE = "handoff:rider:pending";

export type Pending = { orderId: number; code: string; at: number; status: "waiting" | "settling" | "paid" | "error"; message?: string };
type RiderCtx = {
  online: boolean;
  deliveries: RiderDelivery[] | undefined;
  reload: () => void;
  pending: Pending[];
  release: (orderId: number, code: string) => Promise<Pending>;
  retryNow: () => void;
  unauthorized: boolean;
};
const Ctx = createContext<RiderCtx | null>(null);
export const useRider = () => useContext(Ctx)!;

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(store.get(key) ?? "") as T;
  } catch {
    return fallback;
  }
}

export function RiderProvider({ children }: { children: React.ReactNode }) {
  const [online, setOnline] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [cached, setCached] = useState<RiderDelivery[] | undefined>();
  const [pending, setPending] = useState<Pending[]>([]);
  const { data, error, reload } = useApi<{ deliveries: RiderDelivery[] }>("/api/rider/deliveries", { poll: 15_000, onUnauthorized: () => setUnauthorized(true) });

  useEffect(() => {
    setOnline(navigator.onLine);
    setCached(readJson<RiderDelivery[] | undefined>(CACHE, undefined));
    setPending(readJson<Pending[]>(QUEUE, []));
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (data) {
      store.set(CACHE, JSON.stringify(data.deliveries));
      setCached(data.deliveries);
    }
  }, [data]);
  // A fetch that fails for lack of network means we're offline, whatever navigator.onLine says.
  useEffect(() => {
    if (error && error.status === 0) setOnline(false);
    else if (data) setOnline(true);
  }, [error, data]);

  const save = (q: Pending[]) => {
    store.set(QUEUE, JSON.stringify(q.filter((p) => p.status !== "paid" || Date.now() - p.at < 3600_000)));
    setPending(q);
  };
  const queueRef = useRef<Pending[]>([]);
  queueRef.current = pending;

  const send = useCallback(
    async (p: Pending): Promise<Pending> => {
      try {
        const r = await api<{ valid: boolean; status: string }>(`/api/rider/deliveries/${p.orderId}/release`, { body: { code: p.code } });
        if (!r.valid) return { ...p, status: "error", message: "The vendor's node rejected this code." };
        return { ...p, status: r.status === "paid" ? "paid" : "settling" };
      } catch (e) {
        const err = e as ApiError;
        if (err.status === 0) {
          setOnline(false);
          return { ...p, status: "waiting" };
        }
        // Node offline or busy: keep it queued and retry.
        if (err.status >= 500 || err.node) return { ...p, status: "waiting", message: err.message };
        return { ...p, status: "error", message: err.message };
      }
    },
    []
  );

  const flush = useCallback(async () => {
    const q = queueRef.current;
    if (!q.some((p) => p.status === "waiting" || p.status === "settling")) return;
    const next: Pending[] = [];
    for (const p of q) next.push(p.status === "waiting" || p.status === "settling" ? await send(p) : p);
    save(next);
    reload();
  }, [send, reload]);

  // Retry automatically every 10 s, and as soon as the phone is back online.
  useEffect(() => {
    const t = setInterval(flush, 10_000);
    return () => clearInterval(t);
  }, [flush]);
  useEffect(() => {
    if (online) flush();
  }, [online, flush]);

  const release = useCallback(
    async (orderId: number, code: string) => {
      const p: Pending = { orderId, code, at: Date.now(), status: "waiting" };
      save([p, ...queueRef.current.filter((x) => x.orderId !== orderId)]);
      const r = await send(p);
      save([r, ...queueRef.current.filter((x) => x.orderId !== orderId)]);
      reload();
      return r;
    },
    [send, reload]
  );

  return (
    <Ctx.Provider value={{ online, deliveries: data?.deliveries ?? cached, reload, pending, release, retryNow: flush, unauthorized }}>{children}</Ctx.Provider>
  );
}

function NetPill() {
  const { online, pending } = useRider();
  const waiting = pending.filter((p) => p.status === "waiting").length;
  return (
    <span className={cx("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold", online ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800")} role="status">
      <span className={cx("h-2 w-2 rounded-full", online ? "bg-brand" : "bg-pending")} aria-hidden />
      {online ? (waiting ? `Sending ${waiting}` : "Online") : "Offline · will retry"}
    </span>
  );
}

export function RiderShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { unauthorized } = useRider();
  const tab = (href: string) => (href === "/rider" ? path === "/rider" || path.startsWith("/rider/deliveries") : path.startsWith(href));
  return (
    <div className="mx-auto flex min-h-[calc(100vh-var(--demo-h,0px))] max-w-[480px] flex-col bg-paper md:border-x md:border-mist">
      <header className="sticky top-[var(--demo-h,0px)] z-30 flex h-14 items-center gap-2 border-b border-mist bg-white px-4">
        <div className="min-w-0 flex-1 whitespace-nowrap">
          <Logo href="/rider" suffix="Rider" />
        </div>
        <NetPill />
        <Link href="/help" className="inline-flex h-10 shrink-0 items-center gap-1 px-1 text-sm font-semibold text-ink-text">
          <CircleHelp className="h-4 w-4" aria-hidden /> Help
        </Link>
      </header>
      <main className="flex-1 px-4 pb-32 pt-4">
        {unauthorized ? (
          <div className="rounded-[14px] border border-mist bg-white p-6 text-center">
            <h1 className="text-xl">Join with your invite link</h1>
            <p className="mt-2 text-sm">Riders join through the link their vendor sends on WhatsApp. Open that link on this phone.</p>
            <LinkButton href="/" className="mt-4">
              Go to Handoff home
            </LinkButton>
          </div>
        ) : (
          children
        )}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-[480px] grid-cols-3 items-end border-t border-mist bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Rider">
        <Link href="/rider" aria-current={tab("/rider") ? "page" : undefined} className={cx("flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold", tab("/rider") ? "text-brand" : "text-muted")}>
          <Package className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Deliveries
        </Link>
        <Link href="/rider/scan" aria-current={tab("/rider/scan") ? "page" : undefined} className="flex flex-col items-center pb-2">
          <span className="-mt-6 flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full bg-brand text-white shadow-lg ring-4 ring-white hover:bg-brand-dark">
            <ScanLine className="h-7 w-7" strokeWidth={1.75} aria-hidden />
            <span className="text-[11px] font-bold tracking-wide">SCAN</span>
          </span>
        </Link>
        <Link href="/rider/earnings" aria-current={tab("/rider/earnings") ? "page" : undefined} className={cx("flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold", tab("/rider/earnings") ? "text-brand" : "text-muted")}>
          <Wallet className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Earnings
        </Link>
      </nav>
    </div>
  );
}
