"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useApi } from "@/components/api";
import { OrderRows } from "@/components/OrderRows";
import type { Dashboard } from "@/components/types";
import { Card, EmptyState, ErrorLine, LinkButton, naira, PageSkeleton, Tile } from "@/components/ui";

const ACTION_LABEL = { open: "Open", assign_rider: "Assign rider", mark_out: "Mark out for delivery", retry: "Open", report: "See report" } as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const { data, error, reload } = useApi<Dashboard>("/api/vendor/dashboard", { poll: 10_000 });
  if (!data) return error ? <ErrorLine error={error.message} onRetry={reload} /> : <PageSkeleton />;
  const t = data.tiles;
  return (
    <div className="fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl md:text-[28px]">
          {greeting()}, {data.vendor.name}
        </h2>
        <LinkButton href="/vendor/orders/new" variant="primary" icon={Plus} className="md:hidden">
          Create order
        </LinkButton>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Tile label="Locked now" tone="blue" value={naira(t.lockedNow.amount)} sub={`${t.lockedNow.orders} order${t.lockedNow.orders === 1 ? "" : "s"}`} />
        <Tile label="Paid today" tone="emerald" value={naira(t.paidToday.amount)} sub={`${t.paidToday.orders} order${t.paidToday.orders === 1 ? "" : "s"}`} />
        <Tile label="Out for delivery" tone="indigo" value={t.outForDelivery} />
        <Tile label="Refunded this week" tone="steel" value={t.refundedThisWeek} />
      </div>

      <Card>
        <h3 className="text-lg">Needs attention</h3>
        {data.attention.length === 0 ? (
          <p className="mt-2 text-muted">Nothing needs you right now.</p>
        ) : (
          <ul className="mt-3 divide-y divide-mist">
            {data.attention.map((a, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="text-ink-text">{a.text}</span>
                <LinkButton href={`/vendor/orders/${a.orderId}`} variant="secondary">
                  {ACTION_LABEL[a.action]}
                </LinkButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-lg">Recent orders</h3>
          <Link href="/vendor/orders" className="text-sm font-semibold text-brand-dark hover:underline">
            See all →
          </Link>
        </div>
        {data.recent.length ? (
          <OrderRows orders={data.recent} />
        ) : (
          <EmptyState text="No orders yet." action={<LinkButton href="/vendor/orders/new" variant="primary" icon={Plus}>Create order</LinkButton>} />
        )}
      </Card>
    </div>
  );
}
