"use client";

import { use } from "react";
import { Hand, KeyRound, MapPinned, MessageCircle, Phone, ScanLine } from "lucide-react";
import { useRider } from "@/components/rider";
import { Badge, Breadcrumb, Caption, Card, LinkButton, naira, Skeleton, type Tone } from "@/components/ui";

const waNumber = (p: string) => p.replace(/\D/g, "").replace(/^0/, "234");

export default function DeliveryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { deliveries } = useRider();
  if (!deliveries) return <Skeleton className="h-96" />;
  const d = deliveries.find((x) => String(x.id) === id);
  if (!d)
    return (
      <Card>
        <p className="text-ink-text">This delivery isn&apos;t assigned to you.</p>
        <LinkButton href="/rider" className="mt-3">
          Back to deliveries
        </LinkButton>
      </Card>
    );
  const active = ["locked", "out_for_delivery", "settling"].includes(d.status);
  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: "Deliveries", href: "/rider" }, { label: d.number }]} />
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl">{d.buyer.name}</h1>
        <Badge tone={d.tone as Tone}>{d.statusLabel}</Badge>
      </div>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <LinkButton href={`tel:${d.buyer.phone}`} icon={Phone}>
            Call
          </LinkButton>
          <LinkButton href={`https://wa.me/${waNumber(d.buyer.phone)}`} target="_blank" rel="noreferrer" icon={MessageCircle}>
            WhatsApp
          </LinkButton>
        </div>
        <div>
          <Caption>Address</Caption>
          <div className="mt-1 text-ink-text">{d.buyer.address}</div>
        </div>
        <LinkButton href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.buyer.address)}`} target="_blank" rel="noreferrer" icon={MapPinned} className="w-full">
          Open in Maps
        </LinkButton>
        <div className="grid grid-cols-2 gap-3 border-t border-mist pt-3">
          <div>
            <Caption>Item</Caption>
            <div className="mt-1 text-ink-text">{d.item.name}</div>
          </div>
          <div>
            <Caption>Locked</Caption>
            <div className="num mt-1 text-ink-text">{naira(d.price)}</div>
          </div>
        </div>
        {d.note && (
          <div>
            <Caption>Note</Caption>
            <div className="mt-1">{d.note}</div>
          </div>
        )}
      </Card>
      {active && (
        <>
          <div className="flex gap-3 rounded-[14px] border-2 border-ink bg-white p-4 text-ink-text">
            <Hand className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
            <p className="font-semibold">Let the buyer check the item while you hold it. Hand over only after a green scan.</p>
          </div>
          <LinkButton href={`/rider/scan?order=${d.id}`} variant="primary" size="lg" icon={ScanLine} className="w-full !h-14 text-lg">
            Scan buyer&apos;s code
          </LinkButton>
          <LinkButton href={`/rider/scan?order=${d.id}&manual=1`} icon={KeyRound} className="w-full">
            Enter code manually
          </LinkButton>
        </>
      )}
    </div>
  );
}
