"use client";

import { use, useState } from "react";
import { Ban, Bike, ChevronDown, ChevronRight, Copy, KeyRound, MessageCircle, Phone, Undo2 } from "lucide-react";
import { api, useAction, useApi } from "@/components/api";
import type { RiderListItem, VendorOrder } from "@/components/types";
import { Badge, Breadcrumb, Button, Caption, Card, Countdown, cx, dateTime, ErrorLine, inputClass, LinkButton, naira, PageSkeleton, Timeline, useToast, type Tone } from "@/components/ui";

const waNumber = (p: string) => p.replace(/\D/g, "").replace(/^0/, "234");
const REASONS = ["Wrong item sent", "Item damaged", "Buyer refused the item", "Couldn't deliver", "Buyer asked to cancel", "Out of stock"];

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const { data: o, error, reload, setData } = useApi<VendorOrder>(`/api/vendor/orders/${id}`, { poll: 5_000 });
  const riders = useApi<{ riders: RiderListItem[] }>("/api/vendor/riders");
  const [panel, setPanel] = useState<null | "code" | "cancel">(null);
  const [code, setCode] = useState("");
  const [codeResult, setCodeResult] = useState<null | boolean>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [showLog, setShowLog] = useState(false);

  const act = useAction(async (path: string, body: unknown = {}, ok?: string) => {
    const r = await api(`/api/vendor/orders/${id}/${path}`, { body });
    const next = (r.order ?? r) as VendorOrder;
    setData(next);
    if (ok) toast(ok);
    return r;
  });

  if (!o) return error ? <ErrorLine error={error.message} onRetry={reload} /> : <PageSkeleton />;
  const a = o.actions;
  const deadline = o.deliveryDeadlineAt && ["locked", "out_for_delivery"].includes(o.status) ? o.deliveryDeadlineAt : null;

  return (
    <div className="fade-in space-y-5">
      <Breadcrumb items={[{ label: "Orders", href: "/vendor/orders" }, { label: o.number }]} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl">
            {o.item.name} <span className="num font-medium text-muted">{o.number}</span>
          </h2>
          <p className="mt-1">
            <span className="num text-ink-text">{naira(o.price)}</span> {o.lockedAt ? (o.status === "paid" ? "paid" : ["refunded", "expired"].includes(o.status) ? "refunded" : "locked") : "not locked yet"} · Delivery fee{" "}
            <span className="num text-ink-text">{naira(o.deliveryFee)}</span> {o.feeRefunded ? "refunded" : o.feePaid ? "paid" : "not paid yet"}
          </p>
          {deadline && (
            <p className={cx("mt-1 text-sm", o.expiringSoon ? "font-semibold text-amber-800" : "")}>
              Refund to the buyer <Countdown to={deadline} /> if not delivered.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {o.expiringSoon && <Badge tone="amber">Expiring soon</Badge>}
          <Badge tone={o.tone as Tone} className="text-sm">
            {o.statusLabel}
          </Badge>
        </div>
      </div>

      {o.settling && (
        <div className="rounded-[10px] border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-800">
          Code accepted at the door. Settling on your payment node{o.settling.attempts > 1 ? ` (try ${o.settling.attempts}, retrying automatically)` : "…"}
        </div>
      )}
      {o.reports.length > 0 && (
        <div className="rounded-[10px] border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Buyer reported a problem:</strong>{" "}
          {(o.reports as { kind: string; message: string | null }[]).map((r) => `${r.kind.replace(/_/g, " ")}${r.message ? ` — "${r.message}"` : ""}`).join("; ")}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card>
          <h3 className="mb-4 text-lg">Timeline</h3>
          <Timeline steps={o.timeline} tone={o.tone as Tone} />
          {o.lockExpiresAt && (
            <p className="mt-5 border-t border-mist pt-3 text-xs text-muted">
              Network safety net: if Handoff were offline, the lock would return the money to the buyer by {dateTime(o.lockExpiresAt)} ({o.lockExpirySource}).
            </p>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="space-y-3">
            <Caption>Buyer</Caption>
            <div className="font-semibold text-ink-text">{o.buyer.name}</div>
            <div className="num text-sm">{o.buyer.phone}</div>
            <div className="flex gap-2">
              <LinkButton href={`tel:${o.buyer.phone}`} icon={Phone}>
                Call
              </LinkButton>
              <LinkButton href={`https://wa.me/${waNumber(o.buyer.phone)}`} target="_blank" rel="noreferrer" icon={MessageCircle}>
                WhatsApp
              </LinkButton>
            </div>
            <Caption className="pt-2">Address</Caption>
            <div className="text-ink-text">{o.buyer.address}</div>
            {o.note && (
              <>
                <Caption className="pt-2">Note</Caption>
                <div>{o.note}</div>
              </>
            )}
          </Card>

          <Card className="space-y-2">
            <label htmlFor="rider" className="block">
              <Caption>Rider</Caption>
            </label>
            {a.canAssignRider ? (
              <div className="flex gap-2">
                <select
                  id="rider"
                  value={o.rider?.id ?? ""}
                  onChange={(e) => act.run("assign", { riderId: e.target.value ? Number(e.target.value) : null }, "Rider assigned")}
                  className={inputClass}
                >
                  <option value="">Assign rider…</option>
                  {riders.data?.riders.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {r.phone ? ` · ${r.phone}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="text-ink-text">{o.rider?.name ?? "—"}</div>
            )}
            {riders.data && riders.data.riders.length === 0 && (
              <p className="text-sm">
                No riders yet.{" "}
                <a href="/vendor/riders" className="font-semibold text-brand-dark underline">
                  Invite a rider
                </a>
              </p>
            )}
          </Card>
        </div>
      </div>

      <Card>
        <h3 className="mb-3 text-lg">Actions</h3>
        <div className="flex flex-wrap gap-2">
          {a.canMarkOut && (
            <Button variant="primary" icon={Bike} disabled={!o.rider} loading={act.busy} onClick={() => act.run("out", {}, "Marked out for delivery")} title={o.rider ? undefined : "Assign a rider first"}>
              Mark out for delivery
            </Button>
          )}
          {a.canEnterCode && (
            <Button icon={KeyRound} onClick={() => setPanel(panel === "code" ? null : "code")} aria-expanded={panel === "code"}>
              Enter buyer&apos;s code manually
            </Button>
          )}
          <Button
            icon={Copy}
            onClick={async () => {
              await navigator.clipboard.writeText(o.checkoutLink).catch(() => undefined);
              toast("Checkout link copied");
            }}
          >
            Copy checkout link
          </Button>
          {a.canRefundFee && (
            <Button icon={Undo2} loading={act.busy} onClick={() => act.run("refund-fee", { reason: "Vendor at fault" }, "Delivery fee refunded")}>
              Refund delivery fee
            </Button>
          )}
          {a.canCancel && (
            <Button variant="danger" icon={Ban} onClick={() => setPanel(panel === "cancel" ? null : "cancel")} aria-expanded={panel === "cancel"}>
              Cancel order
            </Button>
          )}
        </div>
        {!o.rider && a.canMarkOut && <p className="mt-2 text-sm text-muted">Assign a rider to mark this order out for delivery.</p>}

        {panel === "code" && (
          <form
            className="fade-in mt-4 max-w-lg space-y-2 rounded-[12px] border border-mist bg-paper p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setCodeResult(null);
              const r = await act.run("code", { code });
              if (r) {
                setCodeResult(r.valid);
                if (r.valid) {
                  setPanel(null);
                  setCode("");
                  toast(r.status === "paid" ? "Code valid — paid" : "Code valid — settling");
                }
              }
            }}
          >
            <label htmlFor="code" className="block text-sm font-semibold text-ink-text">
              Buyer&apos;s release code
            </label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-…" autoComplete="off" className={cx(inputClass, "num uppercase")} />
            <p className="text-xs text-muted">Only enter it after the buyer has the item and is happy with it.</p>
            <Button type="submit" variant="primary" loading={act.busy} loadingText="Checking…" disabled={!code.trim()}>
              Check code and release payment
            </Button>
            {codeResult === false && <ErrorLine error="Code doesn't match this order — don't hand over the item." />}
          </form>
        )}

        {panel === "cancel" && (
          <form
            className="fade-in mt-4 max-w-lg space-y-3 rounded-[12px] border border-red-200 bg-red-50/40 p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await act.run("cancel", { reason }, "Order cancelled");
              if (r) setPanel(null);
            }}
          >
            <label htmlFor="reason" className="block text-sm font-semibold text-ink-text">
              Reason
            </label>
            <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass}>
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <p className="text-sm">
              {o.lockedAt ? `The locked ${naira(o.price)} goes back to the buyer within seconds.` : "The buyer can't pay this order after you cancel."}
              {o.feePaid && !o.feeRefunded && " If you're at fault, refund the delivery fee too."}
            </p>
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={act.busy} loadingText="Cancelling…">
                Cancel order {o.number}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setPanel(null)}>
                Keep order
              </Button>
            </div>
          </form>
        )}
        <ErrorLine error={act.error} />
      </Card>

      <Card>
        <button onClick={() => setShowLog((s) => !s)} aria-expanded={showLog} className="flex w-full items-center gap-2 text-left text-lg font-bold text-ink-text">
          {showLog ? <ChevronDown className="h-5 w-5" aria-hidden /> : <ChevronRight className="h-5 w-5" aria-hidden />}
          Activity log <span className="num text-sm font-normal text-muted">({o.activity.length})</span>
        </button>
        {showLog && (
          <ul className="fade-in mt-3 divide-y divide-mist text-sm">
            {o.activity.map((ev) => (
              <li key={ev.id} className="flex gap-3 py-2">
                <span className="num w-28 shrink-0 text-muted">{dateTime(ev.at)}</span>
                <span className="w-20 shrink-0 capitalize text-muted">{ev.actor}</span>
                <span className="text-ink-text">
                  <span className="font-medium">{ev.type.replace(/_/g, " ")}</span>
                  {ev.detail ? ` — ${ev.detail}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
