"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, Loader2, Package, Lock } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Shared building blocks of the "Ink and Emerald" design system (brief 5.1).

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

// ---------- Formatting ----------

export const naira = (n: number | null | undefined) => (n === null || n === undefined ? "—" : "₦" + Math.round(n).toLocaleString("en-NG"));

export function clock(ms: number | null | undefined) {
  if (!ms) return "—";
  return new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function dateTime(ms: number | null | undefined) {
  if (!ms) return "—";
  const d = new Date(ms);
  return `${clock(ms)}, ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

/** "2h 10m" (or "45s"). */
export function duration(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

/** Ticks every second for countdowns. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Every time shown two ways: "in 2h 10m (at 04:00, 13 Dec)". */
export function Countdown({ to, prefix = "in" }: { to: number; prefix?: string }) {
  const now = useNow();
  const left = to - now;
  if (left <= 0) return <span>now (at {dateTime(to)})</span>;
  return (
    <span>
      {prefix} <span className="num font-medium text-ink-text">{duration(left)}</span> (at {dateTime(to)})
    </span>
  );
}

// ---------- Status ----------

export type Tone = "amber" | "blue" | "indigo" | "emerald" | "steel" | "red";

// Dot = the status colour from the spec. Text = a darker shade of it, for AA contrast on the tint.
const TONES: Record<Tone, { bg: string; text: string; dot: string }> = {
  amber: { bg: "bg-amber-50", text: "text-amber-800", dot: "bg-pending" },
  blue: { bg: "bg-blue-50", text: "text-blue-700", dot: "bg-locked" },
  indigo: { bg: "bg-indigo-50", text: "text-indigo-700", dot: "bg-out" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-800", dot: "bg-brand" },
  steel: { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-steel" },
  red: { bg: "bg-red-50", text: "text-red-700", dot: "bg-danger" },
};
export const toneDot = (t: Tone) => TONES[t].dot;

export function Badge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const t = TONES[tone];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors duration-150", t.bg, t.text, className)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", t.dot)} aria-hidden />
      {children}
    </span>
  );
}

// ---------- Buttons ----------

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark border border-brand hover:border-brand-dark",
  secondary: "bg-white text-ink-text border border-mist hover:bg-slate-50",
  ghost: "bg-transparent text-ink-text border border-transparent hover:bg-slate-100",
  danger: "bg-white text-danger border border-mist hover:bg-red-50",
};

type BtnProps = {
  variant?: BtnVariant;
  icon?: LucideIcon;
  loading?: boolean;
  loadingText?: string;
  size?: "md" | "lg";
  className?: string;
  children: React.ReactNode;
};

const btnClass = (variant: BtnVariant, size: "md" | "lg", className?: string) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-[10px] px-4 font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    size === "lg" ? "h-12 text-base" : "h-12 text-[15px] md:h-10 md:text-sm",
    BTN[variant],
    className
  );

export function Button({ variant = "secondary", icon: Icon, loading, loadingText, size = "md", className, children, ...rest }: BtnProps & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <button {...rest} disabled={rest.disabled || loading} className={btnClass(variant, size, className)}>
      {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : Icon ? <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden /> : null}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}

export function LinkButton({ href, variant = "secondary", icon: Icon, size = "md", className, children, ...rest }: BtnProps & { href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "href">) {
  const external = /^https?:|^mailto:|^tel:/.test(href);
  const inner = (
    <>
      {Icon && <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />}
      {children}
    </>
  );
  return external ? (
    <a href={href} {...rest} className={btnClass(variant, size, className)}>
      {inner}
    </a>
  ) : (
    <Link href={href} {...rest} className={btnClass(variant, size, className)}>
      {inner}
    </Link>
  );
}

// ---------- Layout pieces ----------

export function Card({ className, children, hover }: { className?: string; children: React.ReactNode; hover?: boolean }) {
  return <div className={cx("rounded-[14px] border border-mist bg-white p-5 md:p-6", hover && "transition-shadow duration-150 hover:shadow-md", className)}>{children}</div>;
}

export function Caption({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("text-xs font-medium uppercase tracking-wide text-muted", className)}>{children}</div>;
}

export function Tile({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: Tone }) {
  return (
    <Card className="!p-5">
      <Caption className="flex items-center gap-2">
        {tone && <span className={cx("h-2 w-2 rounded-full", toneDot(tone))} aria-hidden />}
        {label}
      </Caption>
      <div className="num mt-2 text-2xl font-medium text-ink-text">{value}</div>
      {sub && <div className="mt-1 text-sm text-muted">{sub}</div>}
    </Card>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export function EmptyState({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <div className="relative" aria-hidden>
        <Package className="h-14 w-14 text-mist" strokeWidth={1.25} />
        <Lock className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-white p-0.5 text-locked" strokeWidth={1.75} />
      </div>
      <p className="text-body">{text}</p>
      {action}
    </div>
  );
}

export function ErrorLine({ error, onRetry }: { error: string | null | undefined; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div className="fade-in mt-3 flex flex-wrap items-center gap-3 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
      <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />
      <span className="flex-1">{error}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-text">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-12 w-full rounded-[10px] border border-mist bg-white px-3 text-ink-text placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 md:h-11";

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-muted">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden>/</span>}
          {it.href ? (
            <Link href={it.href} className="font-medium text-body hover:text-ink-text">
              {i === 0 ? "← " : ""}
              {it.label}
            </Link>
          ) : (
            <span className="num text-ink-text">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

// ---------- Timeline ----------

export function Timeline({ steps, tone }: { steps: { key: string; label: string; at: number | null; done: boolean }[]; tone: Tone }) {
  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        // A step that never happened but a later one did (e.g. code entered before "Out for delivery").
        const skipped = !s.done && steps.slice(i + 1).some((x) => x.done);
        const doneTone: Tone = ["refunded", "expired", "cancelled", "refunding"].includes(s.key) ? "steel" : s.key === "paid" ? "emerald" : tone;
        return (
          <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span className={cx("absolute left-[7px] top-4 h-full w-px", s.done ? "bg-slate-300" : "bg-mist")} aria-hidden />}
            <span className={cx("relative z-10 mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2", s.done ? cx(toneDot(doneTone), "border-white ring-1 ring-slate-200") : "border-mist bg-white")} aria-hidden />
            <div className="flex flex-1 items-baseline justify-between gap-3">
              <span className={s.done ? "font-medium text-ink-text" : "text-muted"}>
                {s.label}
                {skipped && <span className="ml-2 text-xs font-medium text-muted">Skipped</span>}
                <span className="sr-only">{s.done ? " — done" : skipped ? "" : " — not yet"}</span>
              </span>
              <span className="num text-sm text-muted">{s.at ? clock(s.at) : ""}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- Toasts ----------

type ToastT = { id: number; text: string; tone: "ok" | "error" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "error") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastT[]>([]);
  const push = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6 md:right-6 md:left-auto md:items-end" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx("fade-in pointer-events-auto flex max-w-sm items-center gap-2 rounded-[10px] px-4 py-3 text-sm font-medium text-white shadow-lg", t.tone === "ok" ? "bg-ink" : "bg-danger")}>
            {t.tone === "ok" ? <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden /> : <CircleAlert className="h-4 w-4" aria-hidden />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
