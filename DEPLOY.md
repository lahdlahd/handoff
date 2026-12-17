# Deploying Handoff on Railway

One Railway service runs the web app and three Fiber testnet nodes (buyer, hub, vendor). The nodes' RPC listens on `127.0.0.1` inside the container, so only the web app is public. A volume at `/data` keeps the node keys, channels and the database across restarts.

On first start, `deploy/start.sh` writes each node's key from its variable, starts the nodes, and `deploy/bootstrap-channels.mjs` opens buyer → hub and hub → vendor channels (1,000 CKB each). On later starts it reuses everything on the volume.

## 1. Files the image needs (not in git)

```bash
cp ~/fiber/target/release/fnn bin/fnn && strip bin/fnn          # fnn built from nervosnetwork/fiber at b417b1d
cp ~/fiber/config/testnet/config.yml fiber/testnet-config.yml
```

The binary must be built on Ubuntu 24.04 (glibc 2.39), the same base as the image.

## 2. Three node keys and a password

```bash
mkdir -p ~/railway-keys && cd ~/railway-keys
for n in buyer hub vendor; do
  echo "=== $n"; ckb-cli account new
  read -p "Paste the lock_arg for $n: " LA
  ckb-cli account export --lock-arg $LA --extended-privkey-path ./$n-exported && head -n 1 ./$n-exported > ./$n.key && rm ./$n-exported
done
openssl rand -hex 16 > password.txt
ckb-cli account list
```

Fund the three **testnet** addresses at https://faucet.nervos.org before deploying. Keep `~/railway-keys` private: it holds the keys.

## 3. Railway

```bash
npm i -g @railway/cli
railway login --browserless
cd ~/handoff
railway init                                  # project name: handoff
railway up --detach                           # creates the service; the first start fails until step 4
railway service                               # link this folder to that service
railway volume add --mount-path /data
railway variables \
  --set "FIBER_SECRET_KEY_PASSWORD=$(cat ~/railway-keys/password.txt)" \
  --set "BUYER_KEY=$(cat ~/railway-keys/buyer.key)" \
  --set "HUB_KEY=$(cat ~/railway-keys/hub.key)" \
  --set "VENDOR_KEY=$(cat ~/railway-keys/vendor.key)" \
  --set FIBER_MODE=fiber --set DEMO_MODE=true --set REFUND_MODE=cancel \
  --set NAIRA_PER_UNIT=1500 --set UNIT_NAME=CKB
railway domain                                # prints https://….up.railway.app
railway variables --set APP_URL=https://<that domain>
railway up --detach
railway logs
```

Any step can also be done in the Railway dashboard: **Volumes** (mount path `/data`), **Variables**, **Settings → Networking → Generate domain**.

In the logs, wait for `[channels] Both channels ready. Handoff can take payments.` (a few minutes, while the funding transactions confirm).

## Variables

| Variable | Value |
|---|---|
| `FIBER_SECRET_KEY_PASSWORD` | encrypts the node keys on the volume — keep it; changing it locks the nodes out |
| `BUYER_KEY`, `HUB_KEY`, `VENDOR_KEY` | first line of each exported key; used once, on first start |
| `FIBER_MODE` | `fiber` |
| `DEMO_MODE` | `true` for the hackathon (demo bar, try-it buttons) |
| `APP_URL` | the public https address (used in rider invite links) |
| `NEXT_PUBLIC_DEMO_VIDEO_URL`, `NEXT_PUBLIC_DEMO_CHAPTERS` | demo video on the landing page (rebuilds the pages) |
| `RUST_LOG` | node log level, default `warn` |
