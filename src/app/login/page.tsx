"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, useAction } from "@/components/api";
import { AuthCard } from "@/components/AuthCard";
import { Button, ErrorLine, Field, inputClass } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/vendor";
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const login = useAction(async () => {
    await api("/api/auth/login", { body: { phone, password } });
    router.replace(next.startsWith("/vendor") ? next : "/vendor");
  });
  return (
    <AuthCard title="Sign in" sub="For vendors. Riders join with their vendor's invite link." footer={<>New to Handoff? <Link href="/signup" className="font-semibold text-brand-dark underline">Sign up as a vendor</Link></>}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          login.run();
        }}
      >
        <Field label="Phone number">
          <input type="tel" required autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Password">
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={login.busy} loadingText="Signing in…">
          Sign in
        </Button>
        <ErrorLine error={login.error} />
      </form>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
