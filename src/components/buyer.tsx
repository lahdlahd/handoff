"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, CircleHelp, Copy, Download, MessageCircle, ShieldCheck, TriangleAlert } from "lucide-react";
import { secretToText } from "@/lib/release-code";
import { store } from "./api";
import { Logo } from "./Logo";
import { Button, cx, useToast } from "./ui";

// Buyer side: one page, no menu. The release code lives only on the buyer's device
// (and wherever they save it); the server never receives it until the rider scans it.

export const codeKey = (publicId: string) => `handoff:code:${publicId}`;
export type SavedOrder = { publicId: string; number: string; item: string; vendor: string; at: number };

export function rememberOrder(o: SavedOrder) {
  let list: SavedOrder[] = [];
  try {
    list = JSON.parse(store.get("handoff:orders") ?? "[]");
  } catch {
    list = [];
  }
  list = [o, ...list.filter((x) => x.publicId !== o.publicId)].slice(0, 50);
  store.set("handoff:orders", JSON.stringify(list));
}

export function savedOrders(): SavedOrder[] {
  try {
    return JSON.parse(store.get("handoff:orders") ?? "[]");
  } catch {
    return [];
  }
}

export function BuyerFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-mist bg-white">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Logo href="/" />
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden items-center gap-1.5 font-semibold text-emerald-800 sm:inline-flex">
              <ShieldCheck className="h-4 w-4" aria-hidden /> Secured by Handoff
            </span>
            <Link href="/help" className="inline-flex items-center gap-1 font-semibold text-ink-text">
              <CircleHelp className="h-4 w-4" aria-hidden /> Help
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-16 pt-5">{children}</main>
    </div>
  );
}

export function StepStrip({ current, done }: { current: number; done: number }) {
  const steps = ["Pay delivery fee", "Lock the price", "Save your release code", "Track your order"];
  return (
    <ol className="mb-5 grid grid-cols-4 gap-2" aria-label="Checkout steps">
      {steps.map((s, i) => {
        const n = i + 1;
        const isDone = n <= done;
        const isCur = n === current;
        return (
          <li key={s} className="flex flex-col gap-1.5" aria-current={isCur ? "step" : undefined}>
            <span className={cx("h-1.5 rounded-full", isDone ? "bg-brand" : isCur ? "bg-ink" : "bg-mist")} aria-hidden />
            <span className={cx("text-[11px] leading-tight sm:text-xs", isCur ? "font-semibold text-ink-text" : isDone ? "text-emerald-800" : "text-muted")}>
              {isDone && <Check className="mr-0.5 inline h-3 w-3" aria-hidden />}
              Step {n}
              <span className="block">{s}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Large QR, the text code, and the three ways to keep it. */
export function ReleaseCodeCard({ secret, order, onSaved }: { secret: string; order: { number: string; item: string; vendor: string; trackUrl: string }; onSaved?: () => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const toast = useToast();
  const text = secretToText(secret);
  useEffect(() => {
    QRCode.toDataURL(secret, { margin: 1, width: 560, errorCorrectionLevel: "M" }).then(setQr);
  }, [secret]);

  const saveImage = async () => {
    if (!qr) return;
    const img = new Image();
    img.src = qr;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = 1040;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#0B1F3A";
    g.font = "700 40px 'Plus Jakarta Sans', sans-serif";
    g.fillText("Handoff release code", 60, 90);
    g.font = "500 28px 'Plus Jakarta Sans', sans-serif";
    g.fillStyle = "#475569";
    g.fillText(`${order.vendor} · ${order.item} · Order ${order.number}`, 60, 140);
    g.drawImage(img, 80, 180, 560, 560);
    g.fillStyle = "#0F172A";
    g.font = "500 26px 'IBM Plex Mono', monospace";
    const parts = text.split("-");
    for (let i = 0; i < parts.length; i += 7) g.fillText(parts.slice(i, i + 7).join("-"), 60, 800 + (i / 7) * 40);
    g.fillStyle = "#B91C1C";
    g.font = "600 24px 'Plus Jakarta Sans', sans-serif";
    g.fillText("Only show this to the rider after you've checked the item.", 60, 960);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `handoff-release-code-${order.number.replace("#", "")}.png`;
    a.click();
    onSaved?.();
    toast("Image saved — keep it in your gallery");
  };

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `My Handoff release code for ${order.vendor} order ${order.number} (${order.item}):\n${text}\n\nOnly show it to the rider after checking the item. Track: ${order.trackUrl}`
  )}`;

  return (
    <div className="rounded-[14px] border-2 border-locked/30 bg-white p-5">
      <h2 className="text-xl">Your release code</h2>
      <p className="mt-1 text-sm">The rider scans this at your door. It releases the payment to {order.vendor}.</p>
      <div className="mt-4 flex justify-center">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt={`Release code QR for order ${order.number}`} className="pop-in aspect-square w-full max-w-[280px] rounded-lg" />
        ) : (
          <div className="skeleton aspect-square w-full max-w-[280px]" />
        )}
      </div>
      <p className="num mt-3 break-words text-center text-sm leading-relaxed tracking-wide text-ink-text">{text}</p>
      <div className="mt-4 flex items-start gap-2 rounded-[10px] bg-red-50 p-3 text-sm font-medium text-red-800" role="note">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Only show this to the rider after you&apos;ve checked the item.
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Button icon={Download} onClick={saveImage}>
          Save to gallery
        </Button>
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          onClick={() => onSaved?.()}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] border border-mist bg-white px-4 font-semibold text-ink-text hover:bg-slate-50 md:h-10 md:text-sm"
        >
          <MessageCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Send to my WhatsApp
        </a>
        <Button
          icon={Copy}
          onClick={async () => {
            await navigator.clipboard.writeText(text).catch(() => undefined);
            onSaved?.();
            toast("Code copied");
          }}
        >
          Copy code
        </Button>
      </div>
    </div>
  );
}
