# Handoff

Pay on delivery, without the risk. The buyer locks the item price in a Fiber hold invoice made from a hash of a secret that only their phone knows. The rider scans the buyer's release code at the door, the app checks it offline, and the vendor's Fiber node settles. **The money only moves when the goods change hands.**

Built for the *Show Me the Use Case* Fiber Network Product Hackathon (Nervos / CKB), December 2026.

## Status

| Part | State |
|---|---|
| Backend (order flow, Fiber RPC, watcher, all API routes) | Done; passes the smoke test in mock mode |
| Frontend: design system, vendor app (dashboard, orders, create, order detail, riders, money, settings), sign-up/sign-in, buyer checkout + release code + tracking + my orders, demo-mode bar | Done |
| Frontend: rider app (join by invite, deliveries, delivery detail, camera scan + manual entry, offline check, queued release with automatic retry, earnings) | Done |
| Frontend: landing page (hero, problem, how it works, features, demo video + our test runs + try it yourself, FAQ with tabs/search/expand all/links), Verify a payment, Help, read-only /demo shop | Done |

Demo-shop orders are given to the demo rider automatically when they lock, so "Try it yourself" works with one person. The demo video comes from `NEXT_PUBLIC_DEMO_VIDEO_URL` (YouTube or Loom); chapters from `NEXT_PUBLIC_DEMO_CHAPTERS`, e.g. `0:00 Create order|0:40 Buyer locks payment`.

## Run it

Requires Node 20+.

```bash
npm install
cp .env.example .env        # FIBER_MODE=fiber uses your nodes; FIBER_MODE=mock needs none
npm run seed                # demo shop "Ada's Closet" + demo rider
npm run smoke               # end-to-end check against mock or real nodes
npm run dev                 # http://localhost:3000
```

Against real nodes, the three `fnn` testnet nodes (buyer, hub, vendor) must be running with ready channels buyer → hub → vendor. Ports in `.env.example` match the day-1 setup (RPC 8227 / 8237 / 8247).

## How Fiber is used

| Step | Fiber call | Node |
|---|---|---|
| Delivery fee | `new_invoice` (normal) → buyer `send_payment` | vendor / buyer |
| Lock the price | `new_invoice` with `payment_hash` = sha256 of the buyer's secret, `hash_algorithm: sha256` (hold invoice) → buyer `send_payment` → invoice `Received` | vendor / buyer |
| Release at the door | `settle_invoice` with the buyer's code as `payment_preimage` | vendor |
| Refund (wrong item, refused, deadline missed) | `cancel_invoice` on the `Received` invoice — buyer refunded in seconds | vendor |
| Rider payout, delivery-fee refund | `send_payment` keysend from the vendor node | vendor |
| Verify a payment | `get_invoice` at the moment of the check | vendor |
| Node status, channels | `node_info`, `list_channels` | vendor |

Tested on our own three testnet nodes (`fnn` at commit `b417b1d`, 2026-12-10):

- Wrong code rejected (`Hash mismatch`); real code settled in **1 s**.
- `cancel_invoice` on a **received** hold invoice refunded the buyer within 10 s. The RPC docs only describe cancelling `Open` invoices, so we pin the tested commit.
- A buyer-side `send_payment` timeout does **not** release a held payment.
- Lock length, read from the nodes' channels: with no limit, Fiber locked for **228 h** (buyer) / 224 h (vendor). With `final_tlc_expiry_delta` 16 h and `tlc_expiry_limit` 24 h: **24.0 h / 20.0 h** on three payments. A 20 h limit finds no route.
- A payment locked and never settled or cancelled came back to the buyer automatically after **18.7 h** (`ExpiryTooSoon`), with no channel closed. The vendor node still listed that invoice as `Received`; the app never relies on it, because its 12 h delivery deadline cancels first.

## Refunds and deadlines

- **Invoice expiry** (1 h): how long the buyer has to pay. Refunds nothing.
- **Delivery deadline** (12 h after locking, `DELIVERY_DEADLINE_MS`): not delivered by then → the watcher cancels the lock → buyer refunded in seconds. This is what countdowns show.
- **Lock expiry**: the network's own safety net if Handoff is offline. The buyer's `send_payment` sets `final_tlc_expiry_delta` = 16 h (Fiber's minimum) and `tlc_expiry_limit` = 24 h; the hub adds its channel's 4 h, so the buyer's end is about 20 h. Without these two fields our node locked for ~100 h (14 Dec 2026). Both ends are read from the nodes' channels when the payment locks and stored per order.

## The release code

32 random bytes made in the buyer's browser (`src/lib/release-code.ts`). The QR holds it as hex; the text code is the same bytes in Crockford base32, grouped by 4. Only its sha256 is sent to the server. The server sees the code only when the rider (or the vendor, typing it) submits it at the door, keeps it until the vendor's node has settled (for retries), then deletes it.

## Real vs mocked

- **Real:** Fiber testnet channels, hold invoices, settle, cancel-refund, routing through our hub, the app, the test orders (run by our team in all three roles).
- **Mocked / demo:** the demo shop "Ada's Closet"; buyers pay from a pre-funded server-side buyer node (no naira); rider payouts go to a demo wallet (our hub node) unless the rider adds their own node; one shared vendor node for every vendor in this build (each vendor gets their own node in production); amounts shown in naira at a fixed demo rate (₦1,500 = 1 CKB).

## Hosting

See [DEPLOY.md](DEPLOY.md): one Railway service runs the app and the three Fiber nodes, with a volume for keys, channels and the database.

## Layout

```
src/lib/fiber/        Fiber client: rpc.ts (real nodes), mock.ts (no nodes), types.ts
src/lib/services/     orders.ts (flow), watcher.ts (status sync, deadlines, retries), views.ts (screen data), accounts.ts
src/lib/release-code.ts  secret, hash, QR/text code, offline check (browser + server)
src/app/api/          route handlers
scripts/              seed.ts, smoke.ts
```
