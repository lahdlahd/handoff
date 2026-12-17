"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { CheckCircle2, Flashlight, KeyRound, Loader2, RefreshCw, XCircle } from "lucide-react";
import { codeMatches } from "@/lib/release-code";
import { useRider } from "@/components/rider";
import type { RiderDelivery } from "@/components/types";
import { Button, Card, cx, inputClass, LinkButton, naira } from "@/components/ui";

type Result = { kind: "valid"; order: RiderDelivery } | { kind: "invalid"; note?: string } | null;
const ACTIVE = ["locked", "out_for_delivery", "settling"];

function Camera({ onCode, paused }: { onCode: (text: string) => void; paused: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "on" | "blocked" | "none">("starting");
  const [torch, setTorch] = useState<null | boolean>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  // Keep the camera running when the callback changes.
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let last = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState("none");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch (e) {
        return setState((e as Error).name === "NotAllowedError" ? "blocked" : "none");
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      track.current = stream.getVideoTracks()[0];
      const caps = (track.current.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorch(caps.torch ? false : null);
      setState("on");
      const tick = (t: number) => {
        raf = requestAnimationFrame(tick);
        if (pausedRef.current || t - last < 150 || v.readyState < 2) return;
        last = t;
        const w = (canvas.width = v.videoWidth);
        const h = (canvas.height = v.videoHeight);
        ctx.drawImage(v, 0, 0, w, h);
        const qr = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        if (qr?.data) onCodeRef.current(qr.data);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-[14px] bg-ink">
      <video ref={video} playsInline muted className={cx("aspect-[3/4] w-full object-cover", state !== "on" && "invisible")} />
      {state === "on" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
          <div className="h-[62%] w-[78%] rounded-[18px] border-4 border-white/90 shadow-[0_0_0_9999px_rgba(11,31,58,0.45)]" />
        </div>
      )}
      {state !== "on" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white">
          {state === "starting" ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin" aria-hidden /> Starting camera…
            </>
          ) : state === "blocked" ? (
            <>Camera access is blocked. Allow the camera for this site, or enter the code manually below.</>
          ) : (
            <>No camera found on this device. Enter the code manually below.</>
          )}
        </div>
      )}
      {state === "on" && (
        <p className="absolute inset-x-0 top-3 text-center text-sm font-semibold text-white">Point at the buyer&apos;s release code</p>
      )}
      {torch !== null && (
        <button
          onClick={async () => {
            await track.current?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).catch(() => undefined);
            setTorch(!torch);
          }}
          className="absolute bottom-3 right-3 inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-ink-text"
        >
          <Flashlight className="h-4 w-4" aria-hidden /> {torch ? "Torch off" : "Torch on"}
        </button>
      )}
    </div>
  );
}

function ScanScreen() {
  const sp = useSearchParams();
  const orderId = sp.get("order");
  const { deliveries, online, pending, release, retryNow } = useRider();
  const [manual, setManual] = useState(sp.get("manual") === "1");
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<Result>(null);
  const checking = useRef(false);

  const target = orderId ? deliveries?.find((d) => String(d.id) === orderId) : undefined;
  const candidates = (target ? [target] : deliveries ?? []).filter((d) => ACTIVE.includes(d.status) && d.paymentHash);

  const check = useCallback(
    async (code: string) => {
      if (checking.current || result) return;
      checking.current = true;
      try {
        // Offline check: hash the code on this phone and compare with the order's saved hash.
        let match: RiderDelivery | undefined;
        for (const d of candidates) if (await codeMatches(code, d.paymentHash!)) match = d;
        if (!match && target) {
          const other = (deliveries ?? []).find((d) => d.id !== target.id && ACTIVE.includes(d.status) && d.paymentHash);
          if (other && (await codeMatches(code, other.paymentHash!))) return setResult({ kind: "invalid", note: `This code is for order ${other.number}, not ${target.number}.` });
        }
        if (!match) return setResult({ kind: "invalid" });
        if (navigator.vibrate) navigator.vibrate(120);
        setResult({ kind: "valid", order: match });
        await release(match.id, code.trim());
      } finally {
        checking.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [candidates.map((c) => c.id).join(","), result, release]
  );

  const reset = () => {
    setResult(null);
    setTyped("");
  };

  if (!deliveries) return <Card>Loading your deliveries…</Card>;
  if (orderId && !target)
    return (
      <Card>
        <p className="text-ink-text">This delivery isn&apos;t on your list.</p>
        <LinkButton href="/rider" className="mt-3">
          Back to deliveries
        </LinkButton>
      </Card>
    );

  if (result?.kind === "valid") {
    const o = result.order;
    const p = pending.find((x) => x.orderId === o.id);
    const paid = p?.status === "paid" || o.status === "paid";
    return (
      <div className="space-y-4">
        <div className="rounded-[14px] bg-brand p-6 text-white" role="alert">
          <CheckCircle2 className="pop-in h-14 w-14" strokeWidth={2} aria-hidden />
          <h1 className="mt-3 text-2xl text-white">Code valid — hand over the item</h1>
          <p className="mt-1 text-emerald-50">
            {o.item.name} for {o.buyer.name} · <span className="num">{o.number}</span>
          </p>
        </div>
        <Card className="space-y-3">
          {paid ? (
            <p className="flex items-center gap-2 font-semibold text-emerald-800">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> Paid ✓ <span className="num">{naira(o.price)}</span> to {o.vendor.name}
            </p>
          ) : p?.status === "error" ? (
            <p className="font-semibold text-red-700">{p.message ?? "Couldn't confirm the payment."} Call your vendor.</p>
          ) : !online || p?.status === "waiting" ? (
            <>
              <p className="font-semibold text-amber-800">Will confirm payment when you&apos;re back online.</p>
              <p className="text-sm">The code is genuine, so the payment is guaranteed. The app keeps trying on its own.</p>
              <Button icon={RefreshCw} onClick={retryNow}>
                Retry now
              </Button>
            </>
          ) : (
            <p className="flex items-center gap-2 font-semibold text-indigo-700">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Payment settling…
            </p>
          )}
        </Card>
        <LinkButton href="/rider" variant={paid ? "primary" : "secondary"} className="w-full">
          Back to deliveries
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl">{target ? `Scan code · ${target.number}` : "Scan code"}</h1>
      {target && (
        <p className="text-sm">
          {target.buyer.name} · {target.item.name} · <span className="num text-ink-text">{naira(target.price)}</span> locked
        </p>
      )}
      {candidates.length === 0 && <Card className="text-sm">You have no deliveries waiting for a code.</Card>}

      {result?.kind === "invalid" ? (
        <div className="space-y-3">
          <div className="rounded-[14px] bg-danger p-6 text-white" role="alert">
            <XCircle className="pop-in h-14 w-14" strokeWidth={2} aria-hidden />
            <h2 className="mt-3 text-2xl text-white">Code doesn&apos;t match this order — don&apos;t hand over</h2>
            {result.note && <p className="mt-1 text-red-50">{result.note}</p>}
            <p className="mt-1 text-red-50">A transfer screenshot is not a release code. Only a green scan counts.</p>
          </div>
          <Button variant="primary" size="lg" icon={RefreshCw} className="w-full" onClick={reset}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          {!manual && <Camera onCode={check} paused={!!result} />}
          <Button icon={KeyRound} className="w-full" onClick={() => setManual((m) => !m)} aria-expanded={manual}>
            {manual ? "Use the camera" : "Enter code manually"}
          </Button>
          {manual && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (typed.trim()) check(typed);
              }}
            >
              <label htmlFor="code" className="block text-sm font-semibold text-ink-text">
                Buyer&apos;s text code
              </label>
              <textarea id="code" value={typed} onChange={(e) => setTyped(e.target.value)} rows={3} autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-…" className={cx(inputClass, "num h-auto py-2 uppercase")} />
              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={!typed.trim()}>
                Check code
              </Button>
            </form>
          )}
          <p className="text-center text-xs text-muted">The check runs on this phone — it works without network.</p>
        </>
      )}
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense>
      <ScanScreen />
    </Suspense>
  );
}
