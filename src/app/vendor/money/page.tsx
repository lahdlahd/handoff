"use client";

import { Copy, Download, ExternalLink } from "lucide-react";
import { useApi } from "@/components/api";
import type { Money } from "@/components/types";
import { Badge, Caption, Card, dateTime, EmptyState, ErrorLine, LinkButton, naira, PageSkeleton, Tile, useToast, type Tone } from "@/components/ui";

const TYPE: Record<string, string> = { delivery_fee: "Delivery fee", item: "Item", rider_payout: "Rider payout", fee_refund: "Delivery fee refund", item_refund: "Item refund" };
const STATUS_TONE: Record<string, Tone> = { paid: "emerald", locked: "blue", pending: "amber", owed: "amber", refunded: "steel", failed: "red" };

export default function MoneyPage() {
  const { data, error, reload } = useApi<Money>("/api/vendor/money", { poll: 20_000 });
  const toast = useToast();
  if (!data) return error ? <ErrorLine error={error.message} onRetry={reload} /> : <PageSkeleton />;
  const t = data.tiles;
  const n = data.node;
  return (
    <div className="fade-in space-y-5">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
        <Tile label="Node balance" value={naira(t.nodeBalance)} />
        <Tile label="Channel capacity" value={naira(t.channelCapacity)} />
        <Tile label="Paid this week" tone="emerald" value={naira(t.paidThisWeek)} />
        <Tile label="Delivery fees" value={naira(t.deliveryFees)} />
        <Tile label="Rider payouts" value={naira(t.riderPayouts)} />
      </div>
      <p className="text-xs text-muted">
        Amounts in naira at the demo rate ₦{data.rate.nairaPerUnit.toLocaleString("en-NG")} = 1 {data.rate.unit}. Testnet build — not real money yet.
      </p>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">Payments</h2>
          <LinkButton href="/api/vendor/money/csv" icon={Download}>
            Export CSV
          </LinkButton>
        </div>
        {data.payments.length === 0 ? (
          <EmptyState text="No payments yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-mist text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 text-right font-medium">Amount</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id} className="border-b border-mist last:border-0">
                    <td className="num py-2.5 pr-3 text-muted">{dateTime(p.at)}</td>
                    <td className="num py-2.5 pr-3">{p.order_id ? <a href={`/vendor/orders/${p.order_id}`} className="font-medium text-ink-text underline-offset-2 hover:underline">#{p.order_id}</a> : "—"}</td>
                    <td className="py-2.5 pr-3 text-ink-text">
                      {TYPE[p.type] ?? p.type}
                      {p.rider_name ? ` · ${p.rider_name}` : ""}
                    </td>
                    <td className={`num py-2.5 pr-3 text-right ${p.direction === "out" ? "text-body" : "text-ink-text"}`}>
                      {p.direction === "out" ? "−" : "+"}
                      {naira(p.amount)}
                    </td>
                    <td className="py-2.5">
                      <Badge tone={STATUS_TONE[p.status] ?? "steel"}>{p.status.replace(/^./, (c) => c.toUpperCase())}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg">Payment node</h2>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge tone={n.online ? "emerald" : "red"}>{n.online ? "Online" : "Offline"}</Badge>
          <span>{n.network}</span>
          {n.mode === "mock" && <Badge tone="amber">Mock mode</Badge>}
        </div>
        {n.pubkey && (
          <div>
            <Caption>Node ID</Caption>
            <div className="mt-1 flex items-center gap-2">
              <span className="num text-sm text-ink-text">
                {n.pubkey.slice(0, 10)}…{n.pubkey.slice(-8)}
              </span>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(n.pubkey!).catch(() => undefined);
                  toast("Node ID copied");
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-mist px-3 text-sm font-semibold text-ink-text"
              >
                <Copy className="h-4 w-4" aria-hidden /> Copy
              </button>
            </div>
          </div>
        )}
        <div>
          <Caption>Channels</Caption>
          <ul className="mt-2 space-y-2">
            {n.channels.map((c) => (
              <li key={c.channelId} className="flex flex-wrap items-center gap-3 rounded-[10px] border border-mist p-3 text-sm">
                <span className="num text-ink-text">{c.channelId.slice(0, 10)}…</span>
                <span>{c.state}</span>
                <span>
                  Can send <span className="num text-ink-text">{naira(c.localBalance)}</span> · can receive <span className="num text-ink-text">{naira(c.remoteBalance)}</span>
                </span>
                {c.explorerUrl && (
                  <a href={c.explorerUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 font-semibold text-brand-dark hover:underline">
                    Open on CKB explorer <ExternalLink className="h-4 w-4" aria-hidden />
                  </a>
                )}
              </li>
            ))}
            {n.channels.length === 0 && <li className="text-sm text-muted">No channels.</li>}
          </ul>
        </div>
      </Card>
    </div>
  );
}
