import { FaqSection } from "@/components/faq";
import { HowItWorks } from "@/components/HowItWorks";
import { SiteFooter, SiteHeader } from "@/components/site";

export const metadata = { title: "Help and FAQ — Handoff" };

const GLOSSARY = [
  ["Locked", "The buyer's money has left their wallet but hasn't reached the vendor. Only the buyer's release code moves it to the vendor."],
  ["Release code", "A QR code (and a text code) made on the buyer's phone. Scanning it at the door pays the vendor."],
  ["Delivery deadline", "If an order isn't delivered by this time (12 hours after locking), it's cancelled and the buyer gets the money back within seconds."],
  ["Refund at expiry", "The network's own safety net: even if Handoff were offline, locked money goes back to the buyer automatically within 24 hours."],
  ["Testnet", "A test version of the payment network with test money. Nothing on this build is real money."],
];

export default function HelpPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] space-y-14 px-4 py-12 md:px-6">
        <div>
          <h1 className="text-[34px] md:text-[52px]">Help</h1>
          <p className="mt-2 text-lg">How Handoff works, and answers for buyers, vendors and riders.</p>
        </div>
        <section aria-labelledby="how">
          <h2 id="how" className="mb-5 text-[26px] md:text-[34px]">
            How it works
          </h2>
          <HowItWorks />
        </section>
        <section aria-labelledby="faq" className="max-w-3xl">
          <h2 id="faq" className="mb-5 text-[26px] md:text-[34px]">
            Questions people ask
          </h2>
          <FaqSection />
        </section>
        <section aria-labelledby="glossary" className="max-w-3xl">
          <h2 id="glossary" className="mb-5 text-[26px] md:text-[34px]">
            Words we use
          </h2>
          <dl className="divide-y divide-mist rounded-[14px] border border-mist bg-white">
            {GLOSSARY.map(([t, d]) => (
              <div key={t} className="grid gap-1 px-5 py-4 md:grid-cols-[200px_1fr]">
                <dt className="font-semibold text-ink-text">{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="max-w-3xl rounded-[14px] border border-mist bg-white p-6">
          <h2 className="text-xl">Still need help?</h2>
          <p className="mt-1">
            Message the Handoff team on{" "}
            <a href="https://x.com/_joelad" target="_blank" rel="noreferrer" className="font-semibold text-brand-dark underline">
              X
            </a>
            . Buyers: for anything about your order, contact the vendor first — their number is on your order page.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
