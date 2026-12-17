"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "./api";
import { cx } from "./ui";

// Hackathon only (DEMO_MODE=true): switch between the vendor, rider and buyer experiences.
export function DemoBar() {
  const path = usePathname();
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api("/api/auth/me").then((m) => setOn(!!m.demoMode)).catch(() => setOn(false));
  }, []);

  const visible = on && !["/", "/verify", "/help"].includes(path) && !path.startsWith("/demo");
  useEffect(() => {
    document.documentElement.style.setProperty("--demo-h", visible ? "36px" : "0px");
  }, [visible]);

  if (!visible) return null;
  const current = path.startsWith("/vendor") ? "vendor" : path.startsWith("/rider") ? "rider" : path.startsWith("/pay") || path.startsWith("/order") || path.startsWith("/my-orders") ? "buyer" : null;

  const go = async (role: "vendor" | "rider" | "buyer") => {
    setBusy(role);
    try {
      const r = await api("/api/demo/session", { body: { role } });
      router.push(r.redirect);
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="sticky top-0 z-50 flex h-9 items-center justify-center gap-1 bg-ink px-3 text-xs text-slate-300" role="region" aria-label="Demo mode">
      <span className="mr-1 hidden sm:inline">Demo mode — View as:</span>
      <span className="mr-1 sm:hidden">Demo · View as:</span>
      {(["vendor", "rider", "buyer"] as const).map((r) => (
        <button
          key={r}
          onClick={() => go(r)}
          disabled={!!busy}
          aria-current={current === r ? "page" : undefined}
          className={cx("rounded-md px-2.5 py-1 font-semibold capitalize transition-colors", current === r ? "bg-white text-ink" : "text-white hover:bg-ink-light")}
        >
          {busy === r ? "Opening…" : r}
        </button>
      ))}
    </div>
  );
}
