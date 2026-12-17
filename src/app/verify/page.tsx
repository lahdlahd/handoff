"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { api, useAction } from "@/components/api";
import { SiteFooter, SiteHeader } from "@/components/site";
import type { VerifyResult } from "@/components/types";
import { Badge, Button, Card, clock, ErrorLine, inputClass, naira, type Tone } from "@/components/ui";

const LABEL: Record<string, { tone: Tone; badge: string; line: string }> = {
  paid: { tone: "emerald", badge: "Paid", line: "paid to the vendor." },
  locked: { tone: "blue", badge: "Locked", line: "locked — not yet paid to the vendor. Don't treat it as paid until the rider's scan turns green." },
  refunded: { tone: "steel", badge: "Refunded", line: "returned to the buyer. Not paid." },
  not_paid: { tone: "amber", badge: "Not paid", line: "not paid. No money has arrived for this order." },
};

function VerifyInner() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [r, setR] = useState<VerifyResult | null>(null);
  const check = useAction(async (query: string) => setR(await api<VerifyResult>(`/api/verify?q=${encodeURIComponent(query)}`)));
  useEffect(() => {
    const first = sp.get("q");
    if (first) check.run(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto max-w-xl px-4 py-12 md:py-20">
      <h1 className="text-[34px] leading-tight md:text-[52px]">Verify a payment</h1>
      <p className="mt-2 text-lg">Got a payment screenshot? Check the real status here.</p>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) check.run(q);
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Order number</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number, e.g. #1043" className={`${inputClass} num`} />
        </label>
        <Button type="submit" variant="primary" loading={check.busy} loadingText="Checking…">
          Check
        </Button>
      </form>
      <ErrorLine error={check.error} />

      {r && (
        <Card className="fade-in mt-6">
          {r.found ? (
            <>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-1 h-6 w-6 text-ink-text" aria-hidden />
                <div className="flex-1">
                  <div className="text-sm text-muted">
                    Order <span className="num">{r.number}</span> · {r.vendor} · {r.item}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink-text">Status:</span>
                    <Badge tone={LABEL[r.result].tone} className="text-sm">
                      {LABEL[r.result].badge}
                    </Badge>
                  </div>
                  <p className="mt-2 text-ink-text">
                    <span className="num">{naira(r.price)}</span> — {LABEL[r.result].line}
                  </p>
                  <p className="mt-3 text-sm text-muted">
                    {r.noPayment
                      ? `The buyer never locked a payment for this order. Checked at ${clock(r.checkedAt)}.`
                      : r.checkedLive
                        ? `Checked from the vendor's payment node at ${clock(r.checkedAt)}.`
                        : "The vendor's payment node didn't answer, so this shows Handoff's last record. Try again in a minute."}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-1 h-6 w-6 text-danger" aria-hidden />
              <div>
                <div className="font-semibold text-ink-text">No such order — the screenshot may be fake.</div>
                <p className="mt-1 text-sm">Check the number with the vendor. Don&apos;t hand over goods for a payment you can&apos;t verify.</p>
              </div>
            </div>
          )}
        </Card>
      )}
      <p className="mt-8 text-sm">A screenshot can be edited. This page reads the payment from the vendor&apos;s own Fiber node at the moment you check, so it can&apos;t be faked.</p>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <>
      <SiteHeader />
      <Suspense>
        <VerifyInner />
      </Suspense>
      <SiteFooter />
    </>
  );
}
