"use client";

import { useEffect, useState } from "react";
import { api, useAction, useApi } from "@/components/api";
import { Badge, Button, Card, ErrorLine, Field, inputClass, PageSkeleton, useToast } from "@/components/ui";

type S = {
  profile: { name: string; phone: string; logoUrl: string | null; pickupAddress: string | null };
  defaults: { deliveryFee: number; riderFee: number };
  lock: { deliveryDeadlineHours: number; refundMode: string };
  node: { online: boolean; network: string; mode: string; pubkey: string | null };
  sharedNode: boolean;
};

export default function SettingsPage() {
  const { data, error, reload, setData } = useApi<S>("/api/vendor/settings");
  const [f, setF] = useState({ name: "", pickupAddress: "", logoUrl: "", defaultDeliveryFee: "", riderFee: "" });
  const toast = useToast();
  useEffect(() => {
    if (data)
      setF({
        name: data.profile.name,
        pickupAddress: data.profile.pickupAddress ?? "",
        logoUrl: data.profile.logoUrl ?? "",
        defaultDeliveryFee: String(data.defaults.deliveryFee),
        riderFee: String(data.defaults.riderFee),
      });
  }, [data]);
  const save = useAction(async () => {
    const r = await api<S>("/api/vendor/settings", {
      method: "PATCH",
      body: { name: f.name, pickupAddress: f.pickupAddress || null, logoUrl: f.logoUrl || null, defaultDeliveryFee: Number(f.defaultDeliveryFee) || 0, riderFee: Number(f.riderFee) || 0 },
    });
    setData(r);
    toast("Settings saved");
  });
  if (!data) return error ? <ErrorLine error={error.message} onRetry={reload} /> : <PageSkeleton />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <form
      className="max-w-2xl space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <Card className="space-y-4">
        <h2 className="text-lg">Business profile</h2>
        <Field label="Business name">
          <input value={f.name} onChange={set("name")} className={inputClass} />
        </Field>
        <Field label="Phone" hint="Your sign-in number. Contact support to change it.">
          <input value={data.profile.phone} disabled className={`${inputClass} num bg-slate-50`} />
        </Field>
        <Field label="Pickup address">
          <input value={f.pickupAddress} onChange={set("pickupAddress")} className={inputClass} />
        </Field>
        <Field label="Logo link (optional)">
          <input value={f.logoUrl} onChange={set("logoUrl")} placeholder="https://…" className={inputClass} />
        </Field>
      </Card>
      <Card className="space-y-4">
        <h2 className="text-lg">Defaults</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default delivery fee (₦)">
            <input inputMode="numeric" value={f.defaultDeliveryFee} onChange={set("defaultDeliveryFee")} className={`${inputClass} num`} />
          </Field>
          <Field label="Rider payout per delivery (₦)" hint="Paid to the rider right after the buyer's code is scanned.">
            <input inputMode="numeric" value={f.riderFee} onChange={set("riderFee")} className={`${inputClass} num`} />
          </Field>
        </div>
        <div className="rounded-[10px] bg-paper p-3 text-sm">
          <strong className="text-ink-text">Delivery deadline: {data.lock.deliveryDeadlineHours} hours</strong> after the buyer locks the price. If the order isn&apos;t delivered by then, it&apos;s cancelled and the
          buyer gets the money back within seconds.
        </div>
      </Card>
      <Card className="space-y-2">
        <h2 className="text-lg">Payment node</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={data.node.online ? "emerald" : "red"}>{data.node.online ? "Connected" : "Offline"}</Badge>
          <span>{data.node.network}</span>
          {data.node.mode === "mock" && <Badge tone="amber">Mock mode</Badge>}
        </div>
        {data.sharedNode && <p className="text-sm text-muted">New vendors share a testnet node in this build. Each vendor gets their own node in production.</p>}
      </Card>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" loading={save.busy} loadingText="Saving…">
          Save settings
        </Button>
      </div>
      <ErrorLine error={save.error} />
    </form>
  );
}
