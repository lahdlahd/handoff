"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Copy, ImagePlus, MessageCircle, QrCode, Plus } from "lucide-react";
import { api, useAction, useApi } from "@/components/api";
import { Breadcrumb, Button, Card, ErrorLine, Field, inputClass, LinkButton, naira, useToast } from "@/components/ui";

type Created = { order: { id: number; number: string; publicId: string; buyer: { name: string; phone: string } }; link: string };

/** Shrinks a photo to a small JPEG data URL, so it can be stored with the order. */
async function photoToDataUrl(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

const waNumber = (p: string) => p.replace(/\D/g, "").replace(/^0/, "234");

export default function CreateOrderPage() {
  const settings = useApi<{ defaults: { deliveryFee: number } }>("/api/vendor/settings");
  const [f, setF] = useState({ itemName: "", price: "", deliveryFee: "", buyerName: "", buyerPhone: "", deliveryAddress: "", note: "" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [done, setDone] = useState<Created | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const toast = useToast();
  const filled = useRef(false);

  useEffect(() => {
    if (!filled.current && settings.data) {
      filled.current = true;
      setF((x) => ({ ...x, deliveryFee: x.deliveryFee || String(settings.data!.defaults.deliveryFee) }));
    }
  }, [settings.data]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const price = Number(f.price) || 0;
  const fee = Number(f.deliveryFee) || 0;

  const create = useAction(async () => {
    const r = await api<Created>("/api/vendor/orders", {
      body: { ...f, price, deliveryFee: fee, itemPhoto: photo, note: f.note || null },
    });
    // The link uses the address the vendor is on, so it works wherever the app is hosted.
    setDone({ ...r, link: `${window.location.origin}/pay/${r.order.publicId}` });
    toast(`Order ${r.order.number} created`);
  });

  if (done) {
    const msg = `Hi ${done.order.buyer.name}, here's your Handoff checkout for order ${done.order.number}. Pay the delivery fee and lock the price — I only get paid when you receive the item: ${done.link}`;
    return (
      <div className="fade-in mx-auto max-w-2xl">
        <Breadcrumb items={[{ label: "Orders", href: "/vendor/orders" }, { label: done.order.number }]} />
        <Card>
          <h2 className="text-xl">Order {done.order.number} is ready</h2>
          <p className="mt-1">Send this checkout link to {done.order.buyer.name.replace(/\.$/, "")}.</p>
          <div className="num mt-4 break-all rounded-[10px] border border-mist bg-paper p-3 text-sm text-ink-text">{done.link}</div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <Button
              variant="primary"
              icon={Copy}
              onClick={async () => {
                await navigator.clipboard.writeText(done.link).catch(() => undefined);
                toast("Link copied");
              }}
            >
              Copy link
            </Button>
            <LinkButton href={`https://wa.me/${waNumber(done.order.buyer.phone)}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" icon={MessageCircle}>
              Share to WhatsApp
            </LinkButton>
            <Button icon={QrCode} onClick={async () => setQr(await QRCode.toDataURL(done.link, { margin: 1, width: 480 }))}>
              Show QR
            </Button>
          </div>
          {qr && (
            <div className="fade-in mt-4 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={`QR code of the checkout link for order ${done.order.number}`} className="h-60 w-60 rounded-lg border border-mist" />
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-2 border-t border-mist pt-4">
            <LinkButton href={`/vendor/orders/${done.order.id}`}>Open order {done.order.number}</LinkButton>
            <Button
              variant="ghost"
              icon={Plus}
              onClick={() => {
                setDone(null);
                setQr(null);
                setPhoto(null);
                setF((x) => ({ ...x, itemName: "", price: "", buyerName: "", buyerPhone: "", deliveryAddress: "", note: "" }));
              }}
            >
              Create another order
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        create.run();
      }}
      className="grid gap-6 lg:grid-cols-[1fr_340px]"
    >
      <Card className="space-y-5">
        <h2 className="text-lg">Item</h2>
        <Field label="Item name">
          <input required value={f.itemName} onChange={set("itemName")} placeholder="e.g. Ankara gown" className={inputClass} />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-semibold text-ink-text">Photo (optional)</span>
          <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-dashed border-mist p-3 hover:bg-slate-50">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Item photo" className="h-16 w-16 rounded-lg object-cover" />
            ) : (
              <ImagePlus className="h-8 w-8 text-muted" strokeWidth={1.5} aria-hidden />
            )}
            <span className="font-semibold text-ink-text">{photo ? "Change photo" : "Upload photo"}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => e.target.files?.[0] && setPhoto(await photoToDataUrl(e.target.files[0]))} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price (₦)">
            <input required inputMode="numeric" value={f.price} onChange={set("price")} placeholder="15000" className={`${inputClass} num`} />
          </Field>
          <Field label="Delivery fee (₦)" hint="Paid first. Covers the rider's trip.">
            <input required inputMode="numeric" value={f.deliveryFee} onChange={set("deliveryFee")} placeholder="2000" className={`${inputClass} num`} />
          </Field>
        </div>
        <h2 className="pt-2 text-lg">Buyer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Buyer name">
            <input required value={f.buyerName} onChange={set("buyerName")} className={inputClass} />
          </Field>
          <Field label="Buyer phone">
            <input required type="tel" value={f.buyerPhone} onChange={set("buyerPhone")} placeholder="0803 123 4567" className={inputClass} />
          </Field>
        </div>
        <Field label="Delivery address">
          <input required value={f.deliveryAddress} onChange={set("deliveryAddress")} placeholder="12 Allen Ave, Ikeja" className={inputClass} />
        </Field>
        <Field label="Note (optional)">
          <textarea value={f.note} onChange={set("note")} rows={3} className={`${inputClass} h-auto py-2`} />
        </Field>
      </Card>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <Card className="space-y-3 border-ink/10">
          <h2 className="text-lg">Summary</h2>
          <div className="flex justify-between">
            <span>Delivery fee (paid now)</span>
            <span className="num text-ink-text">{naira(fee)}</span>
          </div>
          <div className="flex justify-between">
            <span>Item price (locked)</span>
            <span className="num text-ink-text">{naira(price)}</span>
          </div>
          <p className="rounded-[10px] bg-paper p-3 text-sm text-ink-text">
            Buyer pays <strong className="num">{naira(fee)}</strong> now (delivery) and locks <strong className="num">{naira(price)}</strong>. You get the locked amount when the rider scans the buyer&apos;s code.
          </p>
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={create.busy} loadingText="Creating…">
            Create and get link
          </Button>
          <ErrorLine error={create.error} />
        </Card>
      </div>
    </form>
  );
}
