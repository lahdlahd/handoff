"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Eye } from "lucide-react";
import { useApi } from "@/components/api";
import { SiteFooter, SiteHeader } from "@/components/site";
import type { Dashboard, Money, OrderListItem, VendorOrder } from "@/components/types";
import { Badge, Breadcrumb, Card, clock, Countdown, dateTime, EmptyState, ErrorLine, naira, PageSkeleton, Tile, Timeline, type Tone } from "@/components/ui";

// Read-only view of the demo shop: the team's real test orders. No action buttons.

type Shop = { dashboard: Dashboard; orders: OrderListItem[]; money: Pick<Money, "tiles" | "payments" | "node" | "rate"> };
const TYPE: Record<string, string> = { delivery_fee: "Delivery fee", item: "Item", rider_payout: "Rider payout", fee_refund: "Delivery fee refund", item_refund: "Item refund" };

function OrderView({ id }: { id: string }) {
  const { data: o, error } = useApi<VendorOrder>(`/api/demo/order/${id}`, { poll: 10_000 });
  if (!o) return error ? <ErrorLine error={error.message} /> : <PageSkeleton />;
  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "Demo shop", href: "/demo" }, { label: o.number }]} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl">
            {o.item.name} <span className="num font-medium text-muted">{o.number}</span>
          </h1>
          <p className="mt-1">
            <span className="num text-ink-text">{naira(o.price)}</span> · Delivery fee <span className="num text-ink-text">{naira(o.deliveryFee)}</span> · Buyer {o.buyer.name}
          </p>
          {o.deliveryDeadlineAt && ["locked", "out_for_delivery"].includes(o.status) && (
            <p className="mt-1 text-sm">
              Refund to the buyer <Countdown to={o.deliveryDeadlineAt} /> if not delivered.
            </p>
          )}
        </div>
        <Badge tone={o.tone as Tone} className="text-sm">
          {o.statusLabel}
        </Badge>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card>
          <h2 className="mb-4 text-lg">Timeline</h2>
          <Timeline steps={o.timeline} tone={o.tone as Tone} />
          {o.lockExpiresAt && <p className="mt-5 border-t border-mist pt-3 text-xs text-muted">Lock end read from the nodes: {dateTime(o.lockExpiresAt)} ({o.lockExpirySource}).</p>}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg">Activity log</h2>
          <ul className="divide-y divide-mist text-sm">
            {o.activity.map((ev) => (
              <li key={ev.id} className="flex gap-3 py-2">
                <span className="num w-14 shrink-0 text-muted">{clock(ev.at)}</span>
                <span className="text-ink-text">
                  <span className="font-medium">{ev.type.replace(/_/g, " ")}</span>
                  {ev.detail ? ` — ${ev.detail}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function ShopView() {
  const { data, error } = useApi<Shop>("/api/demo/shop", { poll: 20_000 });
  if (!data) return error ? <ErrorLine error={error.status === 404 ? "The demo shop isn't set up on this server." : error.message} /> : <PageSkeleton />;
  const t = data.dashboard.tiles;
  const m = data.money.tiles;
  return (
    <div className="space-y-6">
      <h1 className="text-[34px]">{data.dashboard.vendor.name}</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Locked now" tone="blue" value={naira(t.lockedNow.amount)} sub={`${t.lockedNow.orders} orders`} />
        <Tile label="Paid today" tone="emerald" value={naira(t.paidToday.amount)} sub={`${t.paidToday.orders} orders`} />
        <Tile label="Out for delivery" tone="indigo" value={t.outForDelivery} />
        <Tile label="Refunded this week" tone="steel" value={t.refundedThisWeek} />
      </div>
      <Card className="!p-3 md:!p-4">
        <h2 className="mb-2 px-1 text-lg">Orders</h2>
        {data.orders.length === 0 ? (
          <EmptyState text="No orders yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-mist text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 text-right font-medium">Amount</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Created</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o.id} className="border-b border-mist last:border-0">
                    <td className="num py-2.5 pr-3 font-medium text-ink-text">{o.number}</td>
                    <td className="py-2.5 pr-3 text-ink-text">{o.item}</td>
                    <td className="num py-2.5 pr-3 text-right text-ink-text">{naira(o.amount)}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={o.tone as Tone}>{o.statusLabel}</Badge>
                    </td>
                    <td className="num py-2.5 pr-3 text-muted">{dateTime(o.createdAt)}</td>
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label="Node balance" value={naira(m.nodeBalance)} />
        <Tile label="Channel capacity" value={naira(m.channelCapacity)} />
        <Tile label="Paid this week" tone="emerald" value={naira(m.paidThisWeek)} />
        <Tile label="Delivery fees" value={naira(m.deliveryFees)} />
        <Tile label="Rider payouts" value={naira(m.riderPayouts)} />
      </div>
      <Card className="!p-3 md:!p-4">
        <h2 className="mb-2 px-1 text-lg">Payments</h2>
        <ul className="divide-y divide-mist text-sm">
          {data.money.payments.slice(0, 20).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <span className="num w-28 text-muted">{dateTime(p.at)}</span>
              <span className="num w-14 text-ink-text">#{p.order_id}</span>
              <span className="flex-1 text-ink-text">{TYPE[p.type] ?? p.type}</span>
              <span className="num text-ink-text">
                {p.direction === "out" ? "−" : "+"}
                {naira(p.amount)}
              </span>
              <span className="w-20 text-right capitalize text-muted">{p.status}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-1 text-xs text-muted">
          Demo rate ₦{data.money.rate.nairaPerUnit.toLocaleString("en-NG")} = 1 {data.money.rate.unit}. Testnet — not real money.
        </p>
      </Card>
    </div>
  );
}

function DemoInner() {
  const id = useSearchParams().get("order");
  return id ? <OrderView id={id} /> : <ShopView />;
}

export default function DemoPage() {
  return (
    <>
      <SiteHeader />
      <div className="border-b border-amber-200 bg-amber-50">
        <p className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-3 text-sm font-semibold text-amber-900 md:px-6">
          <Eye className="h-4 w-4" aria-hidden /> Demo shop — read only. Run by the Handoff team for testing.
        </p>
      </div>
      <main className="mx-auto max-w-[1200px] px-4 py-10 md:px-6">
        <Suspense>
          <DemoInner />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
