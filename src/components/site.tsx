"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, ShieldCheck, X } from "lucide-react";
import { Logo } from "./Logo";
import { LinkButton } from "./ui";

// Public pages: sticky top bar with "Verify a payment" and "Open the app", and the Ink footer.

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#demo", label: "Demo" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-mist bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-4 md:gap-6 md:px-6">
        <Logo />
        <nav className="hidden flex-1 items-center gap-6 text-sm font-semibold text-body lg:flex" aria-label="Site">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-ink-text">
              {l.label}
            </Link>
          ))}
          <Link href="/verify" className="inline-flex items-center gap-1.5 text-ink-text hover:text-brand-dark">
            <ShieldCheck className="h-4 w-4" aria-hidden /> Verify a payment
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <LinkButton href="/vendor" variant="primary" className="whitespace-nowrap px-3 sm:px-4">
            Open the app
          </LinkButton>
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex h-12 items-center gap-1.5 rounded-[10px] border border-mist px-3 text-sm font-semibold text-ink-text md:h-10 lg:hidden">
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />} Menu
          </button>
        </div>
      </div>
      {open && (
        <nav className="fade-in border-t border-mist bg-white px-4 py-2 lg:hidden" aria-label="Site">
          {[...LINKS, { href: "/verify", label: "Verify a payment" }].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex h-12 items-center font-semibold text-ink-text">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-ink text-slate-300">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 md:grid-cols-[1fr_auto] md:px-6">
        <div>
          <Logo light />
          <p className="mt-3 text-white">Pay on delivery, without the risk.</p>
          <p className="mt-4 text-sm">Built for the Fiber Network Product Hackathon.</p>
          <p className="text-sm">Testnet build — not real money yet.</p>
        </div>
        <nav className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm font-semibold text-white" aria-label="Footer">
          <Link href="/vendor">Open the app</Link>
          <Link href="/verify">Verify a payment</Link>
          <Link href="/help">Help and FAQ</Link>
          <Link href="/demo">Demo shop</Link>
          <a href={process.env.NEXT_PUBLIC_GITHUB_URL ?? "https://github.com/lahdlahd"} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={process.env.NEXT_PUBLIC_X_URL ?? "https://x.com/_joelad"} target="_blank" rel="noreferrer">
            X
          </a>
        </nav>
      </div>
    </footer>
  );
}
