"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banknote, Bike, ChevronDown, CircleHelp, House, ListOrdered, LogOut, Menu, Plus, Settings, ShieldCheck, Store, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api, useApi } from "./api";
import { Logo, LogoMark } from "./Logo";
import { cx, LinkButton } from "./ui";

// Vendor app frame (brief 5.5): Ink sidebar on desktop, icon + label rail on tablet,
// labelled bottom tabs + a labelled Menu on mobile. Every action is visible and labelled.

type Nav = { href: string; label: string; short: string; icon: LucideIcon; badge?: number };

const TITLES: [RegExp, string][] = [
  [/^\/vendor\/orders\/new/, "Create order"],
  [/^\/vendor\/orders\/\d+/, "Order"],
  [/^\/vendor\/orders/, "Orders"],
  [/^\/vendor\/riders/, "Riders"],
  [/^\/vendor\/money/, "Money"],
  [/^\/vendor\/settings/, "Settings"],
  [/^\/vendor/, "Dashboard"],
];

function NodePill({ compact }: { compact?: boolean }) {
  const { data } = useApi<{ online: boolean; network: string; mode: string }>("/api/node/status", { poll: 30_000 });
  if (!data) return <span className="h-8 w-28 rounded-full bg-slate-100" aria-hidden />;
  const label = data.online ? (compact ? "Testnet" : `Node online · ${data.network.replace("CKB ", "").replace(/^./, (c) => c.toUpperCase())}`) : "Node offline";
  return (
    <span
      title={data.mode === "mock" ? "Running without Fiber nodes (mock mode)" : "Status read from the vendor's Fiber node"}
      className={cx("inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-xs font-semibold", data.online ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700")}
    >
      <span className={cx("h-2 w-2 rounded-full", data.online ? "bg-brand" : "bg-danger")} aria-hidden />
      {label}
      {data.mode === "mock" && !compact && <span className="font-normal">(mock)</span>}
    </span>
  );
}

export function VendorShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const me = useApi<{ role: string | null; demoMode?: boolean; vendor?: { name: string } }>("/api/auth/me");
  const dash = useApi<{ attention: unknown[] }>(me.data?.role === "vendor" ? "/api/vendor/dashboard" : null, { poll: 20_000 });

  useEffect(() => {
    if (!me.data || me.data.role === "vendor") return;
    // Demo mode: "Open the app" goes straight into the demo shop.
    if (me.data.demoMode)
      api("/api/demo/session", { body: { role: "vendor" } })
        .then(() => me.reload())
        .catch(() => router.replace(`/login?next=${encodeURIComponent(path)}`));
    else router.replace(`/login?next=${encodeURIComponent(path)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.data, path, router]);
  useEffect(() => {
    setMenuOpen(false);
    setAcctOpen(false);
  }, [path]);

  const nav: Nav[] = [
    { href: "/vendor", label: "Dashboard", short: "Home", icon: House },
    { href: "/vendor/orders", label: "Orders", short: "Orders", icon: ListOrdered, badge: dash.data?.attention.length || undefined },
    { href: "/vendor/orders/new", label: "Create order", short: "New", icon: Plus },
    { href: "/vendor/riders", label: "Riders", short: "Riders", icon: Bike },
    { href: "/vendor/money", label: "Money", short: "Money", icon: Banknote },
  ];
  const bottom: Nav[] = [
    { href: "/vendor/settings", label: "Settings", short: "Settings", icon: Settings },
    { href: "/help", label: "Help", short: "Help", icon: CircleHelp },
  ];
  const isActive = (href: string) => (href === "/vendor" ? path === "/vendor" : href === "/vendor/orders" ? path.startsWith("/vendor/orders") && !path.startsWith("/vendor/orders/new") : path.startsWith(href));
  const title = TITLES.find(([re]) => re.test(path))?.[1] ?? "Handoff";
  const signOut = async () => {
    await api("/api/auth/logout", { body: {} }).catch(() => undefined);
    router.replace("/login");
  };

  const SideLink = ({ n }: { n: Nav }) => {
    const active = isActive(n.href);
    return (
      <Link
        href={n.href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "relative flex items-center rounded-[10px] text-sm font-medium transition-colors duration-150",
          "flex-col gap-1 px-1 py-2 text-[11px] lg:flex-row lg:gap-3 lg:px-3 lg:py-2.5 lg:text-sm",
          active ? "bg-ink-light text-white" : "text-slate-300 hover:bg-ink-light hover:text-white"
        )}
      >
        {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-brand" aria-hidden />}
        <n.icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span className="lg:hidden">{n.short}</span>
        <span className="hidden flex-1 lg:inline">{n.label}</span>
        {n.badge ? <span className="num absolute right-1 top-1 rounded-full bg-brand px-1.5 text-[10px] font-semibold text-white lg:static lg:text-xs">{n.badge}</span> : null}
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar: 72px rail with labels on tablet, 256px on desktop */}
      <aside className="sticky top-[var(--demo-h,0px)] hidden h-[calc(100vh-var(--demo-h,0px))] w-[72px] shrink-0 flex-col bg-ink px-2 py-4 md:flex lg:w-64 lg:px-3">
        <div className="mb-6 flex justify-center lg:justify-start lg:px-2">
          <span className="lg:hidden">
            <Link href="/vendor" aria-label="Handoff dashboard">
              <LogoMark light />
            </Link>
          </span>
          <span className="hidden lg:block">
            <Logo light href="/vendor" />
          </span>
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
          {nav.map((n) => (
            <SideLink key={n.href} n={n} />
          ))}
        </nav>
        <div className="mt-4 flex flex-col gap-1 border-t border-white/10 pt-4">
          {bottom.map((n) => (
            <SideLink key={n.href} n={n} />
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar — desktop/tablet */}
        <header className="sticky top-[var(--demo-h,0px)] z-30 hidden h-16 items-center gap-3 border-b border-mist bg-white/95 px-6 backdrop-blur md:flex">
          <h1 className="flex-1 truncate text-xl">{title}</h1>
          <LinkButton href="/vendor/orders/new" variant="primary" icon={Plus}>
            Create order
          </LinkButton>
          <NodePill />
          <div className="relative">
            <button onClick={() => setAcctOpen((o) => !o)} aria-expanded={acctOpen} className="flex h-10 items-center gap-2 rounded-[10px] border border-mist px-3 text-sm font-semibold text-ink-text hover:bg-slate-50">
              <Store className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              <span className="max-w-[140px] truncate">{me.data?.vendor?.name ?? "Account"}</span>
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
            {acctOpen && (
              <div className="fade-in absolute right-0 mt-2 w-52 rounded-[12px] border border-mist bg-white p-1.5 shadow-lg">
                <Link href="/vendor/settings" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-text hover:bg-slate-50">
                  <Store className="h-4 w-4" aria-hidden /> Business profile
                </Link>
                <button onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-text hover:bg-slate-50">
                  <LogOut className="h-4 w-4" aria-hidden /> Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Top bar — mobile */}
        <header className="sticky top-[var(--demo-h,0px)] z-30 flex h-14 items-center gap-2 border-b border-mist bg-white px-4 md:hidden">
          <div className="flex-1">
            <Logo href="/vendor" />
          </div>
          <NodePill compact />
          <button onClick={() => setMenuOpen(true)} className="flex h-10 items-center gap-1.5 rounded-[10px] border border-mist px-3 text-sm font-semibold text-ink-text" aria-expanded={menuOpen}>
            <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Menu
          </button>
        </header>

        {menuOpen && (
          <div className="fixed inset-0 z-40 bg-ink/40 md:hidden" onClick={() => setMenuOpen(false)}>
            <div className="fade-in absolute inset-x-0 top-0 rounded-b-[16px] bg-white p-4" onClick={(e) => e.stopPropagation()}>
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold text-ink-text">{me.data?.vendor?.name ?? "Menu"}</span>
                <button onClick={() => setMenuOpen(false)} className="flex h-10 items-center gap-1.5 rounded-[10px] border border-mist px-3 text-sm font-semibold text-ink-text">
                  <X className="h-5 w-5" aria-hidden /> Close
                </button>
              </div>
              {[
                { href: "/vendor/settings", label: "Settings", icon: Settings },
                { href: "/help", label: "Help", icon: CircleHelp },
                { href: "/verify", label: "Verify a payment", icon: ShieldCheck },
              ].map((i) => (
                <Link key={i.href} href={i.href} className="flex h-12 items-center gap-3 rounded-[10px] px-3 font-medium text-ink-text hover:bg-slate-50">
                  <i.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden /> {i.label}
                </Link>
              ))}
              <button onClick={signOut} className="flex h-12 w-full items-center gap-3 rounded-[10px] px-3 font-medium text-ink-text hover:bg-slate-50">
                <LogOut className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Sign out
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-10 md:pt-6">
          {title !== "Dashboard" && <h1 className="mb-4 text-2xl md:hidden">{title}</h1>}
          {children}
        </main>

        {/* Bottom tabs — mobile, labels always shown */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-mist bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
          {nav.map((n) => {
            const active = isActive(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active ? "text-brand" : "text-muted")}>
                <n.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                {n.short}
                {n.badge ? <span className="num absolute right-[22%] top-2 rounded-full bg-brand px-1.5 text-[10px] text-white">{n.badge}</span> : null}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
