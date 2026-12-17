"use client";

import { useApi } from "@/components/api";
import type { Earnings } from "@/components/types";
import { Badge, Card, dateTime, EmptyState, ErrorLine, naira, Skeleton, Tile, type Tone } from "@/components/ui";

const TONE: Record<string, Tone> = { paid: "emerald", owed: "amber", pending: "amber", failed: "red" };

export default function EarningsPage() {
  const { data, error, reload } = useApi<Earnings>("/api/rider/earnings", { poll: 30_000 });
  if (!data) return error ? <ErrorLine error={error.message} onRetry={reload} /> : <Skeleton className="h-64" />;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Earnings</h1>
      <div className="grid grid-cols-2 gap-3">
        <Tile label="This week" tone="emerald" value={naira(data.thisWeek)} />
        <Tile label="All time" value={naira(data.total)} />
      </div>
      <Card className="!p-0">
        {data.deliveries.length === 0 ? (
          <EmptyState text="No delivery fees yet. You're paid right after each green scan." />
        ) : (
          <ul className="divide-y divide-mist">
            {data.deliveries.map((d) => (
              <li key={`${d.orderId}-${d.at}`} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="text-ink-text">{d.item}</div>
                  <div className="num text-xs text-muted">
                    {d.number} · {dateTime(d.at)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="num font-medium text-ink-text">{naira(d.fee)}</div>
                  <Badge tone={TONE[d.status] ?? "steel"}>{d.status.replace(/^./, (c) => c.toUpperCase())}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
