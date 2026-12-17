"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Link2, Search } from "lucide-react";
import { cx, inputClass, useToast } from "./ui";

// The same questions on the landing page (#faq) and the Help page. Each has its own link (/#faq-<id>).

type Q = { id: string; group: Group; q: string; a: React.ReactNode; text: string };
type Group = "General" | "Buyers" | "Vendors" | "Riders" | "The demo" | "Safety and tech";
const GROUPS: ("All" | Group)[] = ["All", "Buyers", "Vendors", "Riders", "The demo", "Safety and tech"];

const V = <Link href="/verify" className="font-semibold text-brand-dark underline underline-offset-2">Verify a payment</Link>;

const RAW: [string, Group, string, React.ReactNode, string?][] = [
  ["what-is-handoff", "General", "What is Handoff?", "Pay on delivery without cash or fake alerts. The buyer locks the money, the rider scans the buyer's code at the door, and the vendor is paid."],
  ["who-is-it-for", "General", "Who is it for?", "Nigerian vendors who sell online and deliver — on Instagram, WhatsApp, TikTok, X, Facebook, Jiji or their own website — and their buyers and riders."],
  ["cost", "General", "How much does it cost?", "Free during the hackathon (testnet). Later, a small fee per paid order, charged to the vendor."],
  ["money-safe", "Buyers", "Is my money safe before I get the item?", "Yes. It's locked, not sent. The vendor can't take it until you show your release code."],
  ["wrong-item", "Buyers", "What if the item is wrong or damaged?", "Don't show your code. The vendor cancels the order and your money is back within seconds."],
  ["rider-never-comes", "Buyers", "What if the rider never comes?", "Without your code the vendor can't be paid. If the order isn't delivered by its delivery deadline, it's cancelled automatically and your money is back within seconds. Your order page shows the deadline. Even if Handoff is offline, your money returns automatically within 24 hours."],
  ["lost-code", "Buyers", "What if I lose my code?", "Save it to your gallery or send it to your own WhatsApp at checkout. Without it, the payment can't be released, and the money comes back to you when the order is cancelled or reaches its delivery deadline."],
  ["delivery-fee-first", "Buyers", "Why do I pay the delivery fee first?", "It pays the rider for the trip. If the item is wrong, damaged or never arrives, the vendor refunds it. If you refuse without a reason, it isn't refunded."],
  ["when-show-code", "Buyers", "When should I show my code?", "Only after you've checked the item, while the rider is still holding it."],
  ["account", "Buyers", "Do I need an account?", "No. You only need the link the vendor sends you."],
  ["buyer-cancel", "Buyers", "Can I cancel the payment myself?", "Not directly. The vendor can't be paid without your code, the vendor can cancel and refund you in seconds, and an undelivered order is cancelled automatically at its deadline."],
  ["really-paid", "Vendors", "How do I know the buyer really paid?", "Your dashboard shows \"Locked\" straight from your payment node. A screenshot can't fake that."],
  ["when-paid", "Vendors", "When do I get paid?", "As soon as the rider's phone is online after scanning the buyer's code — usually seconds."],
  ["buyer-refuses", "Vendors", "What if the buyer refuses the item?", "The item comes back and you cancel the order; the buyer's money returns in seconds. If the refusal has no reason, the delivery fee covers the trip. If you sent the wrong item, refund the delivery fee."],
  ["history", "Vendors", "Can I see every order's history?", "Yes. Each order has a timeline and an activity log with every step and time."],
  ["code-real", "Riders", "How do I know a code is real?", "The app checks it instantly on your phone. Green means hand over the item; red means don't."],
  ["bad-network", "Riders", "What if my network is bad?", "The check works offline. The app confirms the payment when you're back online, and keeps trying on its own."],
  ["screenshot", "Riders", "What if a buyer shows a transfer screenshot instead?", <>Don&apos;t hand over the item. Only a green scan counts. Anyone can check a payment on {V}.</>, "Don't hand over the item. Only a green scan counts. Anyone can check a payment on Verify a payment."],
  ["tested", "The demo", "Did you test it?", "Yes. Our team ran every test order end to end on Fiber testnet, playing the vendor, buyer and rider. See \"Our test runs\" on the home page."],
  ["try-it", "The demo", "Can I try it?", "Yes. Use \"Try it yourself\" to be the vendor, buyer or rider. No sign-up, no real money."],
  ["real-money", "The demo", "Is this real money?", "Not yet. It runs on testnet with test funds. Naira payments are on the roadmap."],
  ["held-by-handoff", "Safety and tech", "Is the money held by Handoff?", "No. It's locked in the payment itself, and only the buyer's code can release it to the vendor."],
  ["runs-on", "Safety and tech", "What does it run on?", "Fiber Network, a fast, low-cost payment network on the CKB blockchain."],
  ["fake-payment", "Safety and tech", "Can someone fake a payment?", <>A screenshot can be faked; a Handoff payment can&apos;t. Paste the order number into {V} to see its real status.</>, "A screenshot can be faked; a Handoff payment can't. Paste the order number into Verify a payment to see its real status."],
  ["is-it-live", "Safety and tech", "Is it live?", "It's a hackathon build on testnet. Don't use it for real sales yet."],
];

export const FAQ: Q[] = RAW.map(([id, group, q, a, text]) => ({ id, group, q, a, text: text ?? (typeof a === "string" ? a : q) }));

export function FaqSection({ idPrefix = "faq-" }: { idPrefix?: string }) {
  const [group, setGroup] = useState<"All" | Group>("All");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toast = useToast();

  // Open (and scroll to) a question linked as /#faq-<id>.
  useEffect(() => {
    const openFromHash = () => {
      const id = window.location.hash.replace(`#${idPrefix}`, "");
      if (id && FAQ.some((f) => f.id === id)) {
        setGroup("All");
        setOpen((s) => new Set([...s, id]));
        setTimeout(() => document.getElementById(`${idPrefix}${id}`)?.scrollIntoView({ block: "center" }), 50);
      }
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [idPrefix]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ.filter((f) => (group === "All" || f.group === group) && (!q || `${f.q} ${f.text}`.toLowerCase().includes(q)));
  }, [group, query]);
  const allOpen = shown.length > 0 && shown.every((f) => open.has(f.id));
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div>
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex gap-2" role="tablist" aria-label="Question groups">
          {GROUPS.map((g) => (
            <button
              key={g}
              role="tab"
              aria-selected={group === g}
              onClick={() => setGroup(g)}
              className={cx("h-10 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors", group === g ? "border-ink bg-ink text-white" : "border-mist bg-white text-ink-text hover:bg-slate-50")}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search questions</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions" className={cx(inputClass, "pl-10")} />
        </label>
        <button
          onClick={() => setOpen(allOpen ? new Set() : new Set(shown.map((f) => f.id)))}
          className="h-12 rounded-[10px] border border-mist bg-white px-4 text-sm font-semibold text-ink-text hover:bg-slate-50 md:h-11"
        >
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <ul className="mt-4 divide-y divide-mist rounded-[14px] border border-mist bg-white">
        {shown.map((f) => {
          const isOpen = open.has(f.id);
          return (
            <li key={f.id} id={`${idPrefix}${f.id}`} className="scroll-mt-28">
              <h3 className="text-base">
                <button onClick={() => toggle(f.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-4 text-left font-semibold text-ink-text md:px-5">
                  <span className="flex-1">{f.q}</span>
                  {group === "All" && <span className="hidden text-xs font-medium text-muted sm:inline">{f.group}</span>}
                  <ChevronDown className={cx("h-5 w-5 shrink-0 transition-transform duration-150", isOpen && "rotate-180")} aria-hidden />
                </button>
              </h3>
              {isOpen && (
                <div className="fade-in flex items-start gap-3 px-4 pb-4 md:px-5">
                  <p className="flex-1">{f.a}</p>
                  <button
                    onClick={async () => {
                      const url = `${window.location.origin}/#${idPrefix}${f.id}`;
                      await navigator.clipboard.writeText(url).catch(() => undefined);
                      toast("Link to this question copied");
                    }}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-mist px-3 text-xs font-semibold text-ink-text"
                  >
                    <Link2 className="h-4 w-4" aria-hidden /> Copy link
                  </button>
                </div>
              )}
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-5 py-6 text-center text-muted">No questions match &ldquo;{query}&rdquo;.</li>}
      </ul>
    </div>
  );
}
