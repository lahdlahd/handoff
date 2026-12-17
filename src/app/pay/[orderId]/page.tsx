"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Lock, Package, Truck, Wallet } from "lucide-react";
import { hashSecret, newSecret } from "@/lib/release-code";
import { api, store, useAction, useApi } from "@/components/api";
import { BuyerFrame, codeKey, ReleaseCodeCard, rememberOrder, StepStrip } from "@/components/buyer";
import type { BuyerOrder } from "@/components/types";
import { Badge, Button, Card, ErrorLine, LinkButton, naira, Skeleton, type Tone } from "@/components/ui";

type PayData = { order: BuyerOrder; wallet: { balance: number | null; note: string }; rate: { nairaPerUnit: number; unit: string } };

export default function CheckoutPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  const { data, error, reload, setData } = useApi<PayData>(`/api/pay/${orderId}`);
  const [secret, setSecret] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [ticked, setTicked] = useState(false);

  useEffect(() => setSecret(store.get(codeKey(orderId))), [orderId]);
  useEffect(() => {
    if (data) rememberOrder({ publicId: orderId, number: data.order.number, item: data.order.item.name, vendor: data.order.vendor.name, at: Date.now() });
  }, [data, orderId]);

  const payFee = useAction(async () => {
    const r = await api<{ order: BuyerOrder }>(`/api/pay/${orderId}/fee`, { body: { pay: true } });
    setData((d) => (d ? { ...d, order: r.order } : d));
  });

  const lock = useAction(async () => {
    // The secret is made here, in the browser, and kept on this device. Only its hash is sent.
    let s = store.get(codeKey(orderId));
    if (!s) {
      s = newSecret();
      store.set(codeKey(orderId), s);
    }
    setSecret(s);
    const r = await api<{ order: BuyerOrder; locked: boolean }>(`/api/pay/${orderId}/lock`, { body: { paymentHash: await hashSecret(s), pay: true } });
    setData((d) => (d ? { ...d, order: r.order } : d));
    if (!r.locked) throw new Error("Your payment hasn't arrived yet. Wait a moment and check again.");
  });

  if (!data)
    return (
      <BuyerFrame>
        {error ? <ErrorLine error={error.status === 404 ? "This checkout link isn't valid. Ask the vendor to send it again." : error.message} onRetry={reload} /> : <div className="space-y-4"><Skeleton className="h-10" /><Skeleton className="h-48" /><Skeleton className="h-32" /></div>}
      </BuyerFrame>
    );

  const o = data.order;
  const locked = !!o.lockedAt;
  const closed = ["paid", "refunded", "expired", "cancelled", "refunding"].includes(o.status);
  const step = !o.feePaid ? 1 : !locked ? 2 : !(saved || ticked) ? 3 : 4;
  const trackUrl = typeof window !== "undefined" ? `${window.location.origin}/order/${orderId}` : `/order/${orderId}`;

  return (
    <BuyerFrame>
      <StepStrip current={step} done={step - 1} />

      <Card className="mb-4">
        <div className="text-sm font-semibold text-muted">{o.vendor.name}</div>
        <div className="mt-3 flex gap-4">
          {o.item.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.item.photo} alt={o.item.name} className="h-24 w-24 shrink-0 rounded-[10px] object-cover" />
          ) : (
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[10px] bg-paper">
              <Package className="h-10 w-10 text-muted" strokeWidth={1.25} aria-hidden />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl">{o.item.name}</h1>
            <div className="num mt-1 text-sm text-muted">Order {o.number}</div>
            <div className="mt-2">
              <Badge tone={o.tone as Tone}>{o.statusLabel}</Badge>
            </div>
          </div>
        </div>
        <dl className="mt-4 space-y-1.5 border-t border-mist pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Price</dt>
            <dd className="num text-ink-text">{naira(o.price)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd className="num text-ink-text">{naira(o.deliveryFee)}</dd>
          </div>
          <div className="flex justify-between border-t border-mist pt-1.5 font-semibold text-ink-text">
            <dt>Total</dt>
            <dd className="num">{naira(o.price + o.deliveryFee)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="mb-4 bg-paper">
        <h2 className="text-base">How Handoff protects you</h2>
        <ol className="mt-2 space-y-1.5 text-sm">
          <li className="flex gap-2"><Truck className="h-4 w-4 shrink-0 translate-y-0.5 text-ink-text" aria-hidden /> 1. Pay the delivery fee now.</li>
          <li className="flex gap-2"><Lock className="h-4 w-4 shrink-0 translate-y-0.5 text-locked" aria-hidden /> 2. Lock the price — the vendor can&apos;t take it until you get the item.</li>
          <li className="flex gap-2"><Package className="h-4 w-4 shrink-0 translate-y-0.5 text-brand" aria-hidden /> 3. Show your release code to the rider only after you check the item.</li>
        </ol>
      </Card>

      {closed && !locked ? (
        <Card>
          <p className="text-ink-text">This order is {o.statusLabel.toLowerCase()} and can&apos;t take payments.</p>
          <LinkButton href={`/order/${orderId}`} className="mt-3">
            See order status
          </LinkButton>
        </Card>
      ) : !locked ? (
        <Card className="space-y-4">
          <div>
            <div className="mb-2 text-sm font-semibold text-ink-text">Step 1</div>
            {o.feePaid ? (
              <p className="flex items-center gap-2 font-semibold text-emerald-800">✓ Delivery fee {naira(o.deliveryFee)} paid</p>
            ) : (
              <>
                <Button variant="primary" size="lg" className="w-full" loading={payFee.busy} loadingText="Paying…" onClick={() => payFee.run()}>
                  Pay delivery fee {naira(o.deliveryFee)}
                </Button>
                <p className="mt-1.5 text-xs text-muted">Covers the rider&apos;s trip. If the vendor sends the wrong item or it never arrives, the vendor refunds it.</p>
                <ErrorLine error={payFee.error} onRetry={() => payFee.run()} />
              </>
            )}
          </div>
          <div className="border-t border-mist pt-4">
            <div className="mb-2 text-sm font-semibold text-ink-text">Step 2</div>
            <Button variant={o.feePaid ? "primary" : "secondary"} size="lg" className="w-full" icon={Lock} disabled={!o.feePaid} loading={lock.busy} loadingText="Locking…" onClick={() => lock.run()}>
              Lock {naira(o.price)}
            </Button>
            <p className="mt-1.5 text-xs text-muted">The money is locked, not sent. Your phone makes a release code that only you hold.</p>
            <ErrorLine error={lock.error} onRetry={() => lock.run()} />
          </div>
          <div className="flex items-center gap-2 rounded-[10px] border border-mist p-3 text-sm">
            <Wallet className="h-5 w-5 text-muted" strokeWidth={1.75} aria-hidden />
            <span className="flex-1">
              Wallet: Demo wallet · <span className="num text-ink-text">{naira(data.wallet.balance)}</span> testnet balance
            </span>
          </div>
          <p className="text-xs text-muted">
            {data.wallet.note} Demo rate: ₦{data.rate.nairaPerUnit.toLocaleString("en-NG")} = 1 {data.rate.unit}.
          </p>
        </Card>
      ) : secret ? (
        <div className="space-y-4">
          <ReleaseCodeCard secret={secret} order={{ number: o.number, item: o.item.name, vendor: o.vendor.name, trackUrl }} onSaved={() => setSaved(true)} />
          <Card className="space-y-3">
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={ticked || saved} onChange={(e) => setTicked(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#0F9D6E]" />
              <span className="text-ink-text">I&apos;ve saved my code. I know the vendor can&apos;t be paid without it.</span>
            </label>
            {saved || ticked ? (
              <LinkButton href={`/order/${orderId}`} variant="primary" size="lg" className="w-full">
                Track my order
              </LinkButton>
            ) : (
              <Button variant="primary" size="lg" className="w-full" disabled>
                Track my order
              </Button>
            )}
            {!(saved || ticked) && <p className="text-xs text-muted">Save your code first: Save to gallery, Send to my WhatsApp, or Copy code.</p>}
          </Card>
        </div>
      ) : (
        <Card>
          <p className="text-ink-text">The price is locked. Your release code was saved on the device that locked it — use the image or the WhatsApp message you saved.</p>
          <LinkButton href={`/order/${orderId}`} variant="primary" className="mt-3">
            Track my order
          </LinkButton>
        </Card>
      )}

      <p className="mt-6 text-center text-xs text-muted">
        Testnet build — not real money yet. <Link href="/help" className="underline">How Handoff works</Link>
      </p>
    </BuyerFrame>
  );
}
