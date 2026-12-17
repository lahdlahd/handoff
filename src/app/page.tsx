import Link from "next/link";
import { AlertTriangle, Bike, CheckCircle2, Clock3, Lock, QrCode, RotateCcw, ScanLine, ShieldCheck, ShoppingBag, Store, WifiOff, ListChecks } from "lucide-react";
import { FaqSection } from "@/components/faq";
import { HowItWorks } from "@/components/HowItWorks";
import { DemoVideo, PhoneMock, TestRunsBlock, TryItYourself } from "@/components/landing";
import { SiteFooter, SiteHeader } from "@/components/site";
import { LinkButton } from "@/components/ui";

const H2 = "text-[26px] leading-tight md:text-[34px]";

export default function Landing() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* 1. Hero */}
        <section className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 py-14 md:px-6 md:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-mist bg-white px-3 py-1 text-sm font-semibold text-ink-text">
              <span className="h-2 w-2 rounded-full bg-brand" aria-hidden /> For Nigerian vendors who sell online and deliver
            </p>
            <h1 className="text-[34px] leading-[1.1] md:text-[52px]">Pay on delivery, without the risk.</h1>
            <p className="mt-5 max-w-xl text-lg">
              Buyers lock the money before you dispatch. It&apos;s released only when the rider scans the buyer&apos;s code at the door. No fake alerts. No wasted trips.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/vendor" variant="primary" size="lg">
                Open the app
              </LinkButton>
              <LinkButton href="/#how" size="lg">
                See how it works
              </LinkButton>
            </div>
          </div>
          <PhoneMock />
        </section>

        {/* 2. The problem */}
        <section className="border-y border-mist bg-white">
          <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
            <h2 className={H2}>Selling online and delivering means picking a risk</h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <div className="rounded-[14px] border border-mist p-6">
                <h3 className="text-xl">Pay before delivery</h3>
                <p className="mt-2">Buyers fear being scammed — fake vendors, &ldquo;what I ordered vs what I got&rdquo; — so many refuse to pay first.</p>
              </div>
              <div className="rounded-[14px] border border-mist p-6">
                <h3 className="text-xl">Pay on delivery</h3>
                <ul className="mt-2 space-y-2">
                  <li className="flex gap-2"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-pending" aria-hidden /> Fake transfer alerts: a doctored screenshot, goods handed over, no money.</li>
                  <li className="flex gap-2"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-pending" aria-hidden /> Failed deliveries: buyer not home or refuses at the door — a wasted trip.</li>
                  <li className="flex gap-2"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-pending" aria-hidden /> Riders carrying cash, and remitting it late or not at all.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 3. How it works */}
        <section id="how" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 md:px-6">
          <h2 className={H2}>How it works</h2>
          <p className="mt-2 text-lg">The money only moves when the goods change hands.</p>
          <div className="mt-8">
            <HowItWorks />
          </div>
        </section>

        {/* 4. Who it's for */}
        <section className="border-y border-mist bg-white">
          <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
            <h2 className={H2}>Nigerian vendors who sell online and deliver</h2>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Where vendors sell">
              {["Instagram", "WhatsApp", "TikTok", "X", "Facebook", "Jiji", "Your website"].map((c) => (
                <li key={c} className="rounded-full border border-mist bg-paper px-4 py-2 text-sm font-semibold text-ink-text">
                  {c}
                </li>
              ))}
            </ul>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {[
                { icon: Store, t: "Vendors", b: "See real money locked on your own payment node before you dispatch. Paid the moment the code is scanned." },
                { icon: ShoppingBag, t: "Buyers", b: "Your money is locked, not sent. Check the item first; if it's wrong, the money comes back." },
                { icon: Bike, t: "Riders", b: "No cash to carry. One scan tells you whether to hand over — even with no network." },
              ].map((c) => (
                <div key={c.t} className="rounded-[14px] border border-mist p-6">
                  <c.icon className="h-7 w-7 text-brand" strokeWidth={1.75} aria-hidden />
                  <h3 className="mt-3 text-lg">{c.t}</h3>
                  <p className="mt-1">{c.b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Features */}
        <section id="features" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 md:px-6">
          <h2 className={H2}>Features</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Lock, t: "Locked payments", b: "The buyer's money is held in the payment itself until the code is shown." },
              { icon: QrCode, t: "Release code at the door", b: "Made on the buyer's phone. Only its fingerprint ever reaches our server before delivery." },
              { icon: WifiOff, t: "Offline code check for riders", b: "The rider's phone checks the code itself. Payment confirms when the network is back." },
              { icon: ShieldCheck, t: "Verify any payment", b: "Anyone can check an order's real status, read live from the vendor's node." },
              { icon: RotateCcw, t: "Automatic refunds", b: "Wrong item or no delivery: money back within seconds. Undelivered orders are cancelled at their deadline." },
              { icon: ListChecks, t: "Order timeline", b: "Every step with its time, plus an activity log for disputes." },
            ].map((f) => (
              <div key={f.t} className="rounded-[14px] border border-mist bg-white p-6">
                <f.icon className="h-6 w-6 text-brand" strokeWidth={1.75} aria-hidden />
                <h3 className="mt-3 text-lg">{f.t}</h3>
                <p className="mt-1 text-sm">{f.b}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Why it can't be faked */}
        <section className="bg-ink text-slate-300">
          <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-16 md:grid-cols-[1.3fr_1fr] md:px-6">
            <div>
              <h2 className={`${H2} text-white`}>Why it can&apos;t be faked</h2>
              <p className="mt-4 text-lg text-slate-200">
                The rider&apos;s app checks the code, and the payment status comes from the vendor&apos;s own payment node. A screenshot can&apos;t do that.
              </p>
              <Link href="/verify" className="mt-6 inline-flex h-12 items-center gap-2 rounded-[10px] bg-white px-5 font-semibold text-ink hover:bg-slate-100">
                <ShieldCheck className="h-5 w-5" aria-hidden /> Verify a payment
              </Link>
              <p className="mt-6 text-sm">Powered by Fiber Network on CKB.</p>
            </div>
            <ul className="space-y-3 text-slate-200">
              <li className="flex gap-3"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" aria-hidden /> Paid in about 1 second after the scan, in our testnet runs.</li>
              <li className="flex gap-3"><ScanLine className="h-5 w-5 shrink-0 text-emerald-300" aria-hidden /> A wrong code is rejected by the phone and by the vendor&apos;s node.</li>
              <li className="flex gap-3"><Clock3 className="h-5 w-5 shrink-0 text-emerald-300" aria-hidden /> Even if Handoff were offline, locked money returns to the buyer within 24 hours.</li>
            </ul>
          </div>
        </section>

        {/* 7. Demo */}
        <section id="demo" className="mx-auto max-w-[1200px] scroll-mt-20 space-y-14 px-4 py-16 md:px-6">
          <div>
            <h2 className={H2}>See it working</h2>
            <div className="mt-6">
              <DemoVideo />
            </div>
          </div>
          <div>
            <h2 className={H2}>We tested it ourselves.</h2>
            <p className="mb-6 mt-2 text-lg">Every order below was run end to end by our team on Fiber testnet.</p>
            <TestRunsBlock />
          </div>
          <div>
            <h2 className={H2}>Try it yourself.</h2>
            <p className="mb-6 mt-2 text-lg">Play all three roles on testnet. No sign-up, no real money.</p>
            <TryItYourself />
          </div>
        </section>

        {/* 8. FAQ */}
        <section id="faq" className="border-t border-mist bg-white">
          <div className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16 md:px-6">
            <h2 className={`${H2} mb-6`}>Questions people ask</h2>
            <FaqSection />
            <p className="mt-6">
              Still have a question?{" "}
              <Link href="/help" className="font-semibold text-brand-dark underline underline-offset-2">
                See the full Help page
              </Link>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
