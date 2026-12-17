"use client";

import { MapPin } from "lucide-react";
import { useRider } from "@/components/rider";
import { Badge, Card, EmptyState, LinkButton, naira, Skeleton, type Tone } from "@/components/ui";

const ACTIVE = ["locked", "out_for_delivery", "settling"];

export default function DeliveriesPage() {
  const { deliveries, online } = useRider();
  if (!deliveries) return <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div>;
  const active = deliveries.filter((d) => ACTIVE.includes(d.status));
  const done = deliveries.filter((d) => !ACTIVE.includes(d.status));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Today&apos;s deliveries</h1>
      {!online && <p className="rounded-[10px] bg-amber-50 p-3 text-sm text-amber-900">You&apos;re offline. Showing your saved deliveries — code checks still work.</p>}
      {active.length === 0 ? (
        <Card>
          <EmptyState text="No deliveries assigned to you right now." />
        </Card>
      ) : (
        <ul className="space-y-3">
          {active.map((d) => (
            <li key={d.id}>
              <Card className="!p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="num text-sm text-muted">{d.number}</div>
                    <div className="text-lg font-semibold text-ink-text">{d.buyer.name}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-sm">
                      <MapPin className="h-4 w-4" aria-hidden /> {d.area}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num font-medium text-ink-text">{naira(d.price)}</div>
                    <div className="text-xs text-muted">locked</div>
                  </div>
                </div>
                <div className="mt-2">
                  <Badge tone={d.tone as Tone}>{d.statusLabel}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <LinkButton href={`/rider/deliveries/${d.id}`}>Open</LinkButton>
                  <LinkButton href={`/rider/scan?order=${d.id}`} variant="primary">
                    Scan code
                  </LinkButton>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <h2 className="pt-2 text-lg">Earlier</h2>
          <ul className="divide-y divide-mist rounded-[14px] border border-mist bg-white">
            {done.slice(0, 10).map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <span className="num text-muted">{d.number}</span> · {d.buyer.name}
                </span>
                <Badge tone={d.tone as Tone}>{d.statusLabel}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
