import { Link2, Lock, QrCode, ScanLine, PackageCheck } from "lucide-react";

export const STEPS = [
  { icon: Link2, title: "Vendor sends a link.", body: "One checkout link per order, shared on WhatsApp, Instagram or anywhere." },
  { icon: Lock, title: "Buyer pays the delivery fee and locks the price.", body: "The money is locked, not sent. The vendor sees it on their own payment node." },
  { icon: QrCode, title: "Buyer gets a release code and keeps it.", body: "Made on the buyer's phone. Saved to the gallery or the buyer's own WhatsApp." },
  { icon: PackageCheck, title: "At the door, the buyer checks the item and shows the code.", body: "The rider holds the item until the code is scanned." },
  { icon: ScanLine, title: "Rider scans → vendor is paid.", body: "If the item is wrong or never comes, the buyer gets the money back." },
];

export function HowItWorks() {
  return (
    <ol className="grid gap-4 md:grid-cols-5">
      {STEPS.map((s, i) => (
        <li key={s.title} className="rounded-[14px] border border-mist bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="num flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-medium text-white">{i + 1}</span>
            <s.icon className="h-5 w-5 text-brand" strokeWidth={1.75} aria-hidden />
          </div>
          <h3 className="mt-3 text-base">{s.title}</h3>
          <p className="mt-1 text-sm">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}
