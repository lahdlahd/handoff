"use client";

import Link from "next/link";
import type { OrderListItem } from "./types";
import { Badge, clock, naira, type Tone } from "./ui";

/** Orders as a table on desktop and cards on mobile. Each row has a visible Open button. */
export function OrderRows({ orders, showRider = true }: { orders: OrderListItem[]; showRider?: boolean }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-mist text-xs uppercase tracking-wide text-muted">
              <th className="py-3 pr-3 font-medium">Order</th>
              <th className="py-3 pr-3 font-medium">Item</th>
              <th className="py-3 pr-3 font-medium">Buyer</th>
              <th className="py-3 pr-3 text-right font-medium">Amount</th>
              <th className="py-3 pr-3 font-medium">Status</th>
              {showRider && <th className="py-3 pr-3 font-medium">Rider</th>}
              <th className="py-3 pr-3 font-medium">Time</th>
              <th className="py-3" />
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-mist last:border-0 hover:bg-slate-50">
                <td className="num py-3 pr-3 font-medium text-ink-text">{o.number}</td>
                <td className="py-3 pr-3 text-ink-text">{o.item}</td>
                <td className="py-3 pr-3">{o.buyer}</td>
                <td className="num py-3 pr-3 text-right text-ink-text">{naira(o.amount)}</td>
                <td className="py-3 pr-3">
                  <Badge tone={o.tone as Tone}>{o.statusLabel}</Badge>
                </td>
                {showRider && <td className="py-3 pr-3">{o.rider ?? <span className="text-muted">—</span>}</td>}
                <td className="num py-3 pr-3 text-muted">{clock(o.createdAt)}</td>
                <td className="py-3 text-right">
                  <Link href={`/vendor/orders/${o.id}`} className="inline-flex h-9 items-center rounded-[10px] border border-mist px-3 font-semibold text-ink-text hover:bg-white">
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {orders.map((o) => (
          <li key={o.id} className="rounded-[14px] border border-mist bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="num text-sm text-muted">
                  {o.number} · {clock(o.createdAt)}
                </div>
                <div className="font-semibold text-ink-text">{o.item}</div>
                <div className="text-sm">{o.buyer}</div>
              </div>
              <div className="num text-right font-medium text-ink-text">{naira(o.amount)}</div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <Badge tone={o.tone as Tone}>{o.statusLabel}</Badge>
              <Link href={`/vendor/orders/${o.id}`} className="inline-flex h-11 items-center rounded-[10px] border border-mist px-4 font-semibold text-ink-text">
                Open
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
