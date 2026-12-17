"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Eye, EyeOff, Flag, MessageCircle, Phone } from "lucide-react";
import { api, store, useAction, useApi } from "@/components/api";
import { BuyerFrame, codeKey, ReleaseCodeCard, rememberOrder, StepStrip } from "@/components/buyer";
import type { BuyerOrder } from "@/components/types";
import { Badge, Button, Caption, Card, Countdown, ErrorLine, inputClass, LinkButton, naira, Skeleton, Timeline, useToast, type Tone } from "@/components/ui";

const PROBLEMS = [
  { kind: "wrong_item", label: "Wrong item" },
  { kind: "damaged", label: "Damaged" },
  { kind: "not_delivered", label: "Not delivered" },
  { kind: "other", label: "Something else" },
] as const;
const waNumber = (p: string) => p.replace(/\D/g, "").replace(/^0/, "234");

export default function TrackingPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  const { data: o, error, reload } = useApi<BuyerOrder>(`/api/order/${orderId}`, { poll: 8_000 });
  const [secret, setSecret] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [kind, setKind] = useState<(typeof PROBLEMS)[number]["kind"]>("wrong_item");
  const [msg, setMsg] = useState("");
  const toast = useToast();

  useEffect(() => setSecret(store.get(codeKey(orderId))), [orderId]);
  useEffect(() => {
    if (o) rememberOrder({ publicId: orderId, number: o.number, item: o.item.name, vendor: o.vendor.name, at: Date.now() });
  }, [o, orderId]);

  const report = useAction(async () => {
    await api(`/api/order/${orderId}/report`, { body: { kind, message: msg || undefined } });
    setReporting(false);
    setMsg("");
    toast("Sent to the vendor");
  });

  if (!o)
    return (
      <BuyerFrame>
        {error ? <ErrorLine error={error.status === 404 ? "Order not found." : error.message} onRetry={reload} /> : <div className="space-y-4"><Skeleton className="h-10" /><Skeleton className="h-64" /></div>}
      </BuyerFrame>
    );

  const active = ["locked", "out_for_delivery"].includes(o.status);
  const done = ["paid", "refunded", "expired", "cancelled"].includes(o.status);
  const trackUrl = typeof window !== "undefined" ? window.location.href : "";

  return (
    <BuyerFrame>
      {o.lockedAt && <StepStrip current={4} done={o.status === "paid" ? 4 : 3} />}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-muted">{o.vendor.name}</div>
          <h1 className="text-2xl">{o.item.name}</h1>
          <div className="num text-sm text-muted">Order {o.number}</div>
        </div>
        <Badge tone={o.tone as Tone} className="text-sm">
          {o.statusLabel}
        </Badge>
      </div>

      {!o.lockedAt && !done && (
        <Card className="mb-4">
          <p className="text-ink-text">You haven&apos;t locked the price yet.</p>
          <LinkButton href={`/pay/${orderId}`} variant="primary" className="mt-3">
            Continue checkout
          </LinkButton>
        </Card>
      )}

      {active && o.deliveryDeadlineAt && (
        <Card className="mb-4 border-blue-200 bg-blue-50/50">
          <div className="font-semibold text-ink-text">
            <span className="num">{naira(o.price)}</span> is locked — not sent.
          </div>
          <p className="mt-1 text-sm">
            If it isn&apos;t delivered, your money comes back automatically <Countdown to={o.deliveryDeadlineAt} />.
          </p>
        </Card>
      )}
      {o.status === "paid" && <Card className="mb-4 border-emerald-200 bg-emerald-50/50 font-semibold text-emerald-900">Delivered. {naira(o.price)} was released to {o.vendor.name}.</Card>}
      {["refunded", "expired"].includes(o.status) && <Card className="mb-4 font-semibold text-ink-text">{naira(o.price)} was returned to you.</Card>}

      {active && (
        <div className="mb-4">
          {secret ? (
            showCode ? (
              <div className="space-y-2">
                <ReleaseCodeCard secret={secret} order={{ number: o.number, item: o.item.name, vendor: o.vendor.name, trackUrl }} />
                <Button icon={EyeOff} className="w-full" onClick={() => setShowCode(false)}>
                  Hide my release code
                </Button>
              </div>
            ) : (
              <Button variant="primary" size="lg" icon={Eye} className="w-full" onClick={() => setShowCode(true)}>
                Show my release code
              </Button>
            )
          ) : (
            <Card className="text-sm">
              <strong className="text-ink-text">Your release code isn&apos;t on this device.</strong> Open the image you saved to your gallery, or the code you sent to your WhatsApp.
            </Card>
          )}
        </div>
      )}

      <Card className="mb-4">
        <h2 className="mb-4 text-lg">Progress</h2>
        <Timeline steps={o.timeline} tone={o.tone as Tone} />
      </Card>

      {o.rider && (
        <Card className="mb-4 space-y-2">
          <Caption>Your rider</Caption>
          <div className="font-semibold text-ink-text">{o.rider.name}</div>
          {o.rider.phone && (
            <div className="flex gap-2">
              <LinkButton href={`tel:${o.rider.phone}`} icon={Phone}>
                Call
              </LinkButton>
              <LinkButton href={`https://wa.me/${waNumber(o.rider.phone)}`} target="_blank" rel="noreferrer" icon={MessageCircle}>
                WhatsApp
              </LinkButton>
            </div>
          )}
        </Card>
      )}

      {!done && o.lockedAt && (
        <Card className="mb-4 space-y-2 bg-paper">
          <h2 className="text-base">What if…</h2>
          <p className="text-sm">
            <strong className="text-ink-text">The item is wrong or damaged?</strong> Don&apos;t show your code. The vendor cancels the order and your money is back within seconds.
          </p>
          <p className="text-sm">
            <strong className="text-ink-text">The rider never comes?</strong> Without your code the vendor can&apos;t be paid.{" "}
            {o.deliveryDeadlineAt ? <>If it isn&apos;t delivered, your money returns automatically <Countdown to={o.deliveryDeadlineAt} prefix="in" />.</> : "Your money returns automatically."}
          </p>
        </Card>
      )}

      {!["refunded", "expired", "cancelled"].includes(o.status) && (
        <Card className="mb-4">
          {reporting ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                report.run();
              }}
            >
              <h2 className="text-base">Report a problem</h2>
              <div className="grid grid-cols-2 gap-2">
                {PROBLEMS.map((p) => (
                  <label key={p.kind} className={`flex h-12 cursor-pointer items-center gap-2 rounded-[10px] border px-3 text-sm font-semibold ${kind === p.kind ? "border-ink bg-ink text-white" : "border-mist text-ink-text"}`}>
                    <input type="radio" name="kind" value={p.kind} checked={kind === p.kind} onChange={() => setKind(p.kind)} className="sr-only" />
                    {p.label}
                  </label>
                ))}
              </div>
              <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} placeholder="Tell the vendor what happened (optional)" className={`${inputClass} h-auto py-2`} />
              <div className="flex gap-2">
                <Button type="submit" variant="primary" loading={report.busy}>
                  Send to vendor
                </Button>
                <Button type="button" variant="ghost" onClick={() => setReporting(false)}>
                  Close
                </Button>
              </div>
              <ErrorLine error={report.error} />
            </form>
          ) : (
            <Button icon={Flag} className="w-full" onClick={() => setReporting(true)}>
              Report a problem
            </Button>
          )}
        </Card>
      )}

      <div className="flex flex-wrap justify-center gap-4 text-sm font-semibold">
        <Link href="/my-orders" className="text-brand-dark underline-offset-2 hover:underline">
          My orders on this device
        </Link>
        <Link href={`/verify?q=${encodeURIComponent(o.number)}`} className="text-brand-dark underline-offset-2 hover:underline">
          Verify this payment
        </Link>
      </div>
    </BuyerFrame>
  );
}
