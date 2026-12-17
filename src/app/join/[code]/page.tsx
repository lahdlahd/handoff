"use client";

import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { api, useAction, useApi } from "@/components/api";
import { AuthCard } from "@/components/AuthCard";
import { Button, ErrorLine, Field, inputClass, LinkButton, Skeleton } from "@/components/ui";

type Invite = { vendor: { name: string }; rider: { name: string; joined: boolean } };

export default function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const { data, error } = useApi<Invite>(`/api/join/${code}`);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const join = useAction(async () => {
    const r = await api<{ redirect: string }>(`/api/join/${code}`, { body: { name: name || data?.rider.name || "", phone } });
    router.replace(r.redirect);
  });

  if (error)
    return (
      <AuthCard title="Invite not found" sub="This invite link isn't valid any more. Ask your vendor to send a new one." footer={null}>
        <LinkButton href="/">Go to Handoff home</LinkButton>
      </AuthCard>
    );
  if (!data) return <div className="p-8"><Skeleton className="mx-auto h-80 max-w-sm" /></div>;

  return (
    <AuthCard title={`Deliver for ${data.vendor.name}`} sub="Join as a rider. You'll see your deliveries and scan buyers' release codes at the door." footer={null}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          join.run();
        }}
      >
        <Field label="Your name">
          <input required value={name || data.rider.name || ""} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Your phone number" hint="Buyers and your vendor use it to reach you.">
          <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={join.busy} loadingText="Joining…">
          {data.rider.joined ? "Sign in as rider" : "Join as rider"}
        </Button>
        <ErrorLine error={join.error} />
      </form>
    </AuthCard>
  );
}
