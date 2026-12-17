import Link from "next/link";
import { Logo } from "./Logo";

export function AuthCard({ title, sub, children, footer }: { title: string; sub: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-36px)] flex-col items-center justify-center px-4 py-10">
      <div className="mb-6">
        <Logo />
      </div>
      <div className="w-full max-w-sm rounded-[14px] border border-mist bg-white p-6">
        <h1 className="text-2xl">{title}</h1>
        <p className="mt-1 text-sm">{sub}</p>
        <div className="mt-5">{children}</div>
      </div>
      <div className="mt-4 text-sm">{footer}</div>
      <Link href="/verify" className="mt-6 text-sm font-semibold text-brand-dark hover:underline">
        Verify a payment
      </Link>
    </div>
  );
}
