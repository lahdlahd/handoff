"use client";

import { useState } from "react";
import { Copy, MessageCircle, UserPlus, UserX } from "lucide-react";
import { api, useAction, useApi } from "@/components/api";
import type { RiderListItem } from "@/components/types";
import { Badge, Button, Card, EmptyState, ErrorLine, Field, inputClass, LinkButton, naira, Skeleton, useToast } from "@/components/ui";

export default function RidersPage() {
  const { data, error, reload } = useApi<{ riders: RiderListItem[] }>("/api/vendor/riders");
  const [name, setName] = useState("");
  const [invite, setInvite] = useState<string | null>(null);
  const toast = useToast();

  const add = useAction(async () => {
    const r = await api<{ inviteLink: string }>("/api/vendor/riders", { body: { name } });
    setInvite(r.inviteLink);
    setName("");
    reload();
  });
  const remove = useAction(async (id: number, who: string) => {
    await api(`/api/vendor/riders/${id}`, { method: "DELETE" });
    toast(`${who} removed`);
    reload();
  });
  const share = (link: string) => `https://wa.me/?text=${encodeURIComponent(`Join my deliveries on Handoff: ${link}`)}`;

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="text-lg">Invite rider</h2>
        <p className="mt-1 text-sm">Make an invite link and send it to your rider on WhatsApp. They open it on their phone to join.</p>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            add.run();
          }}
        >
          <div className="flex-1">
            <Field label="Rider name (optional)">
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Tunde" />
            </Field>
          </div>
          <Button type="submit" variant="primary" icon={UserPlus} loading={add.busy}>
            Invite rider
          </Button>
        </form>
        <ErrorLine error={add.error} />
        {invite && (
          <div className="fade-in mt-4 rounded-[12px] border border-mist bg-paper p-4">
            <div className="text-sm font-semibold text-ink-text">Invite link</div>
            <div className="num mt-1 break-all text-sm">{invite}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <LinkButton href={share(invite)} target="_blank" rel="noreferrer" icon={MessageCircle}>
                Share on WhatsApp
              </LinkButton>
              <Button
                icon={Copy}
                onClick={async () => {
                  await navigator.clipboard.writeText(invite).catch(() => undefined);
                  toast("Invite link copied");
                }}
              >
                Copy link
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-lg">Your riders</h2>
        {!data ? (
          error ? <ErrorLine error={error.message} onRetry={reload} /> : <Skeleton className="h-24" />
        ) : data.riders.length === 0 ? (
          <EmptyState text="No riders yet. Invite one above." />
        ) : (
          <ul className="divide-y divide-mist">
            {data.riders.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-[160px] flex-1">
                  <div className="font-semibold text-ink-text">{r.name}</div>
                  <div className="num text-sm text-muted">{r.phone ?? "Hasn't joined yet"}</div>
                </div>
                {!r.joined && <Badge tone="amber">Invite sent</Badge>}
                <div className="text-sm">
                  <span className="num text-ink-text">{r.activeDeliveries}</span> active · <span className="num text-ink-text">{r.delivered}</span> delivered
                </div>
                <div className="text-sm">
                  Paid <span className="num text-ink-text">{naira(r.totalPaid)}</span>
                  {r.totalOwed > 0 && (
                    <>
                      {" "}· owed <span className="num text-amber-800">{naira(r.totalOwed)}</span>
                    </>
                  )}
                </div>
                {!r.joined && (
                  <LinkButton href={share(r.inviteLink)} target="_blank" rel="noreferrer" icon={MessageCircle}>
                    Resend invite
                  </LinkButton>
                )}
                <Button variant="danger" icon={UserX} onClick={() => remove.run(r.id, r.name)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
        <ErrorLine error={remove.error} />
      </Card>
    </div>
  );
}
