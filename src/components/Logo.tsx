import Link from "next/link";

/** Package outline with a small lock — "Handoff" wordmark. */
export function LogoMark({ className = "h-7 w-7", light }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 3 4 9v14l12 6 12-6V9L16 3Z" fill="none" stroke={light ? "#fff" : "#0B1F3A"} strokeWidth="2" strokeLinejoin="round" />
      <path d="M4 9l12 6 12-6M16 15v14" fill="none" stroke={light ? "#fff" : "#0B1F3A"} strokeWidth="2" strokeLinejoin="round" />
      <rect x="19" y="17" width="10" height="9" rx="2" fill="#0F9D6E" />
      <path d="M21.5 17v-2a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="#0F9D6E" strokeWidth="1.8" />
    </svg>
  );
}

export function Logo({ light, href = "/", suffix }: { light?: boolean; href?: string; suffix?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2" aria-label="Handoff home">
      <LogoMark light={light} />
      <span className={`text-lg font-bold tracking-tight ${light ? "text-white" : "text-ink-text"}`}>Handoff</span>
      {suffix && <span className={`hidden text-sm font-medium min-[380px]:inline ${light ? "text-slate-300" : "text-muted"}`}>· {suffix}</span>}
    </Link>
  );
}
