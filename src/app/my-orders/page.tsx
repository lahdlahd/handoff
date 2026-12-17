"use client";

import { useEffect, useState } from "react";
import { BuyerFrame, savedOrders, type SavedOrder } from "@/components/buyer";
import { Breadcrumb, Card, dateTime, EmptyState, LinkButton } from "@/components/ui";

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<SavedOrder[] | null>(null);
  useEffect(() => setOrders(savedOrders()), []);
  return (
    <BuyerFrame>
      {orders?.[0] && <Breadcrumb items={[{ label: "Back to order", href: `/order/${orders[0].publicId}` }, { label: "My orders" }]} />}
      <h1 className="mb-1 text-2xl">My orders on this device</h1>
      <p className="mb-4 text-sm">Orders you opened in this browser. Clearing your browser removes this list — your saved release codes still work.</p>
      {orders && orders.length === 0 && (
        <Card>
          <EmptyState text="No orders on this device yet. Open the checkout link your vendor sent you." />
        </Card>
      )}
      <ul className="space-y-3">
        {orders?.map((o) => (
          <li key={o.publicId}>
            <Card className="flex items-center justify-between gap-3 !p-4">
              <div>
                <div className="font-semibold text-ink-text">{o.item}</div>
                <div className="text-sm">
                  {o.vendor} · <span className="num">{o.number}</span>
                </div>
                <div className="num text-xs text-muted">Opened {dateTime(o.at)}</div>
              </div>
              <LinkButton href={`/order/${o.publicId}`}>Open</LinkButton>
            </Card>
          </li>
        ))}
      </ul>
    </BuyerFrame>
  );
}
