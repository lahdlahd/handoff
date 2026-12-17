"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { useApi } from "@/components/api";
import { OrderRows } from "@/components/OrderRows";
import type { OrderList } from "@/components/types";
import { Card, cx, EmptyState, ErrorLine, inputClass, LinkButton, Skeleton } from "@/components/ui";

export default function OrdersPage() {
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const { data, error, reload } = useApi<OrderList>(`/api/vendor/orders?filter=${filter}&q=${encodeURIComponent(q)}`, { poll: 15_000 });

  return (
    <div className="space-y-4">
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0" role="tablist" aria-label="Filter by status">
        <div className="flex gap-2">
          {(data?.filters ?? [{ key: "all", label: "All", count: 0 }]).map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cx("h-10 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors", filter === f.key ? "border-ink bg-ink text-white" : "border-mist bg-white text-ink-text hover:bg-slate-50")}
            >
              {f.label} <span className="num ml-1 opacity-70">{f.count}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="relative block max-w-md">
        <span className="sr-only">Search by order number or buyer</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by order number or buyer" className={cx(inputClass, "pl-10")} />
      </label>
      <Card className="!p-3 md:!p-4">
        {!data ? (
          error ? <ErrorLine error={error.message} onRetry={reload} /> : <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : data.orders.length ? (
          <OrderRows orders={data.orders} />
        ) : (
          <EmptyState text={q || filter !== "all" ? "No orders match." : "No orders yet."} action={<LinkButton href="/vendor/orders/new" variant="primary" icon={Plus}>Create order</LinkButton>} />
        )}
      </Card>
    </div>
  );
}
