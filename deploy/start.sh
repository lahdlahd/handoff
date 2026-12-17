#!/usr/bin/env bash
# Starts the three Fiber nodes, waits for them, opens channels on first run, seeds the demo shop,
# then starts the web app. If any process stops, the container exits and Railway restarts it.
set -euo pipefail
DATA="${DATA_DIR:-/data}"
: "${FIBER_SECRET_KEY_PASSWORD:?Set the FIBER_SECRET_KEY_PASSWORD variable}"
export FIBER_SECRET_KEY_PASSWORD
mkdir -p "$DATA/nodes"

rpc() { curl -s -m 5 -X POST "http://127.0.0.1:$1" -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$2\",\"params\":[${3:-}]}"; }

start_node() { # name rpc_port p2p_port key_variable
  local name=$1 rpcp=$2 p2p=$3 keyvar=$4 d="$DATA/nodes/$1"
  mkdir -p "$d/ckb"
  if [ ! -f "$d/config.yml" ]; then
    sed -e "s#listening_addr: \"/ip4/0.0.0.0/tcp/8228\"#listening_addr: \"/ip4/0.0.0.0/tcp/$p2p\"#" \
        -e "s#listening_addr: \"127.0.0.1:8227\"#listening_addr: \"127.0.0.1:$rpcp\"#" \
        /app/fiber/testnet-config.yml > "$d/config.yml"
  fi
  if [ ! -s "$d/ckb/key" ] && [ ! -d "$d/fiber" ]; then
    local key="${!keyvar:-}"
    [ -n "$key" ] || { echo "Missing variable $keyvar (the $name node's private key)"; exit 1; }
    printf '%s\n' "$key" > "$d/ckb/key"
  fi
  echo "[start] $name node: RPC 127.0.0.1:$rpcp, P2P $p2p"
  ( cd "$d" && RUST_LOG="${RUST_LOG:-warn}" /app/bin/fnn -c config.yml -d . 2>&1 | sed -u "s/^/[$name] /" ) &
  PIDS="${PIDS:-} $!"
}

start_node buyer 8227 8228 BUYER_KEY
start_node hub 8237 8238 HUB_KEY
start_node vendor 8247 8248 VENDOR_KEY

for port in 8227 8237 8247; do
  for i in $(seq 1 120); do
    [ -n "$(rpc $port node_info | jq -r '.result.pubkey // empty' 2>/dev/null)" ] && break
    sleep 2
    [ "$i" = 120 ] && { echo "[start] node on $port didn't answer"; exit 1; }
  done
done
export BUYER_PUBKEY=$(rpc 8227 node_info | jq -r .result.pubkey)
export HUB_PUBKEY=$(rpc 8237 node_info | jq -r .result.pubkey)
export VENDOR_PUBKEY=$(rpc 8247 node_info | jq -r .result.pubkey)
export DEMO_RIDER_PUBKEY="${DEMO_RIDER_PUBKEY:-$HUB_PUBKEY}"
echo "[start] buyer $BUYER_PUBKEY"
echo "[start] hub $HUB_PUBKEY"
echo "[start] vendor $VENDOR_PUBKEY"

# Opens buyer -> hub and hub -> vendor channels if they don't exist yet (first run only).
node /app/deploy/bootstrap-channels.mjs 2>&1 | sed -u "s/^/[channels] /" &

cd /app
export FIBER_MODE="${FIBER_MODE:-fiber}" DB_PATH="${DB_PATH:-$DATA/handoff.db}"
npx tsx scripts/seed.ts
npx next start -p "${PORT:-3000}" &
PIDS="$PIDS $!"

# Only the nodes and the web app count; the channel bootstrap is allowed to finish.
wait -n $PIDS
echo "[start] a process stopped — exiting so Railway restarts the service"
exit 1
