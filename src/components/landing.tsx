"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, ExternalLink, Lock, PlayCircle, ScanLine, Store, Bike, ShoppingBag } from "lucide-react";
import { api, useApi } from "./api";
import { LogoMark } from "./Logo";
import type { TestRuns } from "./types";
import { Badge, Button, Caption, Card, clock, dateTime, EmptyState, LinkButton, Skeleton, Tile, useToast, type Tone } from "./ui";

// ---------- Hero phone mock: Locked → rider scans → Paid ----------

export function PhoneMock() {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setFrame(2);
    const t = setInterval(() => setFrame((f) => (f + 1) % 3), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <figure className="relative mx-auto w-[260px]" aria-label="Example: a locked payment is scanned at the door and paid">
      <div className="rounded-[36px] border-[10px] border-ink bg-white p-4 shadow-2xl">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-text">
          <LogoMark className="h-5 w-5" /> Handoff
        </div>
        <div className="mt-4 rounded-[14px] border border-mist p-3">
          <div className="text-xs text-muted">Ada&apos;s Closet · #1043</div>
          <div className="font-semibold text-ink-text">Ankara gown</div>
          <div className="num text-lg text-ink-text">₦15,000</div>
          <div className="mt-2 h-7">
            {frame === 0 && <Badge tone="blue" className="fade-in"><Lock className="h-3 w-3" aria-hidden /> Locked</Badge>}
            {frame === 1 && <Badge tone="indigo" className="fade-in">Rider scanning…</Badge>}
            {frame === 2 && <Badge tone="emerald" className="fade-in">Paid</Badge>}
          </div>
        </div>
        <div className="mt-3 flex h-[180px] items-center justify-center rounded-[14px] bg-paper">
          {frame === 0 && <Lock className="fade-in h-16 w-16 text-locked" strokeWidth={1.5} aria-hidden />}
          {frame === 1 && <ScanLine className="fade-in h-16 w-16 text-out" strokeWidth={1.5} aria-hidden />}
          {frame === 2 && (
            <div className="pop-in flex flex-col items-center gap-2 text-center">
              <CheckCircle2 className="h-16 w-16 text-brand" strokeWidth={1.5} aria-hidden />
              <span className="text-sm font-semibold text-emerald-800">Code valid — paid</span>
            </div>
          )}
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs font-semibold uppercase tracking-wide text-muted">Example</figcaption>
    </figure>
  );
}

// ---------- Demo: video ----------

/** Accepts a YouTube or Loom link and returns an embeddable URL. */
function embedUrl(url: string) {
  const yt = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const loom = url.match(/loom\.com\/share\/(\w+)/);
  if (loom) return `https://www.loom.com/embed/${loom[1]}`;
  return url;
}
const toSec = (t: string) => t.split(":").reduce((s, p) => s * 60 + Number(p), 0);

export function DemoVideo() {
  const url = process.env.NEXT_PUBLIC_DEMO_VIDEO_URL ?? "";
  // "0:00 Create order|0:45 Buyer locks payment|…" — times optional.
  const chapters = (process.env.NEXT_PUBLIC_DEMO_CHAPTERS ?? "Create order|Buyer locks payment|Rider scans code|Vendor paid|Wrong item → refund|Fake screenshot → no handover")
    .split("|")
    .map((c) => {
      const m = c.trim().match(/^(\d+:\d{2})\s+(.*)$/);
      return m ? { t: m[1], label: m[2] } : { t: null, label: c.trim() };
    });
  const [start, setStart] = useState<number | null>(null);
  const src = url ? embedUrl(url) + (start !== null ? `${embedUrl(url).includes("?") ? "&" : "?"}start=${start}&autoplay=1` : "") : "";
  return (
    <div>
      <div className="aspect-video w-full overflow-hidden rounded-[14px] border border-mist bg-slate-200">
        {url ? (
          <iframe key={src} src={src} title="Handoff demo video" className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-600">
            <PlayCircle className="h-14 w-14" strokeWidth={1.25} aria-hidden />
            <span className="font-semibold">Demo video coming soon</span>
          </div>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">Recorded on Fiber testnet. Our team plays the vendor, the buyer and the rider.</p>
      <ol className="mt-3 flex flex-wrap gap-2" aria-label="Chapters">
        {chapters.map((c, i) => (
          <li key={i}>
            {c.t && url ? (
              <button onClick={() => setStart(toSec(c.t!))} className="inline-flex h-9 items-center gap-2 rounded-full border border-mist bg-white px-3 text-sm font-semibold text-ink-text hover:bg-slate-50">
                <span className="num text-muted">{c.t}</span> {c.label}
              </button>
            ) : (
              <span className="inline-flex h-9 items-center rounded-full border border-mist bg-white px-3 text-sm text-ink-text">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- Demo: our test runs ----------

export function TestRunsBlock() {
  const { data, error } = useApi<TestRuns>("/api/demo/runs", { poll: 30_000 });
  const toast = useToast();
  const copy = async (s: string, what: string) => {
    await navigator.clipboard.writeText(s).catch(() => undefined);
    toast(`${what} copied`);
  };
  if (error) return <Card className="text-sm">Test runs aren&apos;t available right now.</Card>;
  if (!data) return <Skeleton className="h-80" />;
  const s = data.stats;
  return (
    <div className="space-y-5">
      {s && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Tile label="Test orders run" value={s.testOrders} />
          <Tile label="Paid on delivery" tone="emerald" value={s.paid} />
          <Tile label="Refunded" tone="steel" value={s.refunded} />
          <Tile label="Fake codes stopped" tone="red" value={s.fakeCodesStopped} />
          <Tile label="Scan to paid" value={s.avgScanToPaidSec !== null ? `${s.avgScanToPaidSec} s` : "—"} sub="average" />
        </div>
      )}
      <Card className="!p-3 md:!p-4">
        {data.orders.length === 0 ? (
          <EmptyState text="Test runs appear here as our team completes orders." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-mist text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 font-medium">Outcome</th>
                  <th className="py-2 pr-3 font-medium">Locked</th>
                  <th className="py-2 pr-3 font-medium">Settled</th>
                  <th className="py-2 pr-3 font-medium">Scan to paid</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {data.orders.slice(0, 20).map((o) => (
                  <tr key={o.id} className="border-b border-mist last:border-0">
                    <td className="num py-2.5 pr-3 font-medium text-ink-text">{o.number}</td>
                    <td className="py-2.5 pr-3 text-ink-text">{o.item}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={o.tone as Tone}>{o.outcome}</Badge>
                    </td>
                    <td className="num py-2.5 pr-3 text-muted">{dateTime(o.lockedAt)}</td>
                    <td className="num py-2.5 pr-3 text-muted">{clock(o.settledAt)}</td>
                    <td className="num py-2.5 pr-3 text-ink-text">{o.scanToPaidSec !== null ? `${o.scanToPaidSec} s` : "—"}</td>
                    <td className="py-2.5 text-right">
                      <Link href={`/demo?order=${o.id}`} className="font-semibold text-brand-dark hover:underline">
                        View order
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card className="space-y-3">
        <h3 className="text-lg">Fiber proof</h3>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <Caption>Vendor node ID</Caption>
            {data.node.pubkey ? (
              <button onClick={() => copy(data.node.pubkey!, "Vendor node ID")} className="num mt-1 inline-flex items-center gap-1.5 text-sm text-ink-text hover:text-brand-dark">
                {data.node.pubkey.slice(0, 10)}…{data.node.pubkey.slice(-6)} <Copy className="h-4 w-4" aria-hidden /> <span className="sr-only">Copy</span>
              </button>
            ) : (
              <div className="mt-1 text-sm">—</div>
            )}
          </div>
          <div>
            <Caption>Hub node ID</Caption>
            {data.hubPubkey ? (
              <button onClick={() => copy(data.hubPubkey!, "Hub node ID")} className="num mt-1 inline-flex items-center gap-1.5 text-sm text-ink-text hover:text-brand-dark">
                {data.hubPubkey.slice(0, 10)}…{data.hubPubkey.slice(-6)} <Copy className="h-4 w-4" aria-hidden /> <span className="sr-only">Copy</span>
              </button>
            ) : (
              <div className="mt-1 text-sm">—</div>
            )}
          </div>
          <div>
            <Caption>Network</Caption>
            <div className="mt-1 text-sm text-ink-text">
              {data.node.network} {data.node.mode === "mock" && <Badge tone="amber">Mock mode</Badge>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.node.channels
            .filter((c) => c.explorerUrl)
            .map((c) => (
              <a key={c.channelId} href={c.explorerUrl!} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-mist px-3 text-sm font-semibold text-ink-text hover:bg-slate-50">
                View channel on CKB explorer <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            ))}
        </div>
      </Card>
      <LinkButton href="/demo">Open the demo shop (read-only)</LinkButton>
    </div>
  );
}

// ---------- Demo: try it yourself ----------

export function TryItYourself() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const go = async (role: "vendor" | "buyer" | "rider", then?: string) => {
    setBusy(role);
    setErr(null);
    try {
      const r = await api("/api/demo/session", { body: { role } });
      router.push(then ?? r.redirect);
    } catch (e) {
      setErr((e as Error).message === "Demo mode is off" ? "Try-it mode is switched off on this server." : (e as Error).message);
      setBusy(null);
    }
  };
  const cards = [
    { role: "vendor" as const, icon: Store, title: "Be the vendor", body: "Create an order and get the checkout link.", cta: "Be the vendor" },
    { role: "buyer" as const, icon: ShoppingBag, title: "Be the buyer", body: "Pay the delivery fee, lock the price and get your release code. Pre-funded testnet wallet.", cta: "Be the buyer" },
    { role: "rider" as const, icon: Bike, title: "Be the rider", body: "Scan the buyer's code. On a computer, \"Enter code manually\" works too.", cta: "Be the rider" },
  ];
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.role} hover className="flex flex-col">
            <c.icon className="h-7 w-7 text-brand" strokeWidth={1.75} aria-hidden />
            <h3 className="mt-3 text-lg">{c.title}</h3>
            <p className="mt-1 flex-1 text-sm">{c.body}</p>
            <Button variant={c.role === "vendor" ? "primary" : "secondary"} className="mt-4 w-full" loading={busy === c.role} loadingText="Opening…" onClick={() => go(c.role)}>
              {c.cta}
            </Button>
          </Card>
        ))}
      </div>
      {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
      <ol className="mt-5 flex flex-col gap-2 text-sm md:flex-row md:flex-wrap md:items-center">
        <li>
          <button onClick={() => go("vendor", "/vendor/orders/new")} className="font-semibold text-brand-dark underline underline-offset-2">
            1. Create an order as the vendor
          </button>
        </li>
        <li aria-hidden className="hidden md:block">→</li>
        <li>
          <button onClick={() => go("buyer")} className="font-semibold text-brand-dark underline underline-offset-2">
            2. Open the link as the buyer
          </button>
        </li>
        <li aria-hidden className="hidden md:block">→</li>
        <li>
          <button onClick={() => go("rider", "/rider")} className="font-semibold text-brand-dark underline underline-offset-2">
            3. Scan or type the code as the rider
          </button>
        </li>
        <li aria-hidden className="hidden md:block">→</li>
        <li>
          <button onClick={() => go("vendor", "/vendor")} className="font-semibold text-brand-dark underline underline-offset-2">
            4. Watch the vendor get paid
          </button>
        </li>
      </ol>
      <p className="mt-3 text-xs text-muted">Testnet only. Demo data may be reset.</p>
    </div>
  );
}
