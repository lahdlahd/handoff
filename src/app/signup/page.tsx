"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useAction } from "@/components/api";
import { AuthCard } from "@/components/AuthCard";
import { Button, ErrorLine, Field, inputClass } from "@/components/ui";

export default function SignupPage() {
  const router = useRouter();
  const [f, setF] = useState({ name: "", phone: "", password: "" });
  const go = useAction(async () => {
    await api("/api/auth/signup", { body: f });
    router.replace("/vendor/settings");
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <AuthCard title="Sign up as a vendor" sub="Take payment on delivery without fake alerts or wasted trips." footer={<>Already have an account? <Link href="/login" className="font-semibold text-brand-dark underline">Sign in</Link></>}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          go.run();
        }}
      >
        <Field label="Business name">
          <input required value={f.name} onChange={set("name")} className={inputClass} />
        </Field>
        <Field label="Phone number">
          <input type="tel" required autoComplete="tel" value={f.phone} onChange={set("phone")} className={inputClass} />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set("password")} className={inputClass} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={go.busy} loadingText="Creating account…">
          Create vendor account
        </Button>
        <p className="text-xs text-muted">Testnet build: new vendors share one test payment node.</p>
        <ErrorLine error={go.error} />
      </form>
    </AuthCard>
  );
}
