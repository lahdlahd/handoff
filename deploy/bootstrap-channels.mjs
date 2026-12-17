// First run only: connects the nodes on localhost and opens buyer -> hub and hub -> vendor channels.
// Safe to run on every start: it does nothing once the channels exist.
import { createHash } from "node:crypto";

const NODES = { buyer: 8227, hub: 8237, vendor: 8247 };
const P2P = { buyer: 8228, hub: 8238, vendor: 8248 };
const FUND = "0x" + (1000n * 100000000n).toString(16); // 1,000 CKB per channel
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpc(node, method, params) {
  const r = await fetch(`http://127.0.0.1:${NODES[node]}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params === undefined ? [] : [params] }),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

// A node's P2P id: base58 of multihash(sha256(compressed pubkey)).
function peerId(pubkey) {
  const d = Buffer.concat([Buffer.from([0x12, 0x20]), createHash("sha256").update(Buffer.from(pubkey, "hex")).digest()]);
  const A = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let n = BigInt("0x" + d.toString("hex"));
  let s = "";
  while (n > 0n) {
    s = A[Number(n % 58n)] + s;
    n /= 58n;
  }
  return s;
}

const channels = async (node) => (await rpc(node, "list_channels", {})).channels ?? [];
const stateOf = (c) => c.state?.state_name ?? c.state;

async function ensure(from, to) {
  const toPk = (await rpc(to, "node_info")).pubkey;
  for (;;) {
    const mine = (await channels(from)).filter((c) => c.pubkey === toPk);
    if (mine.length) return toPk;
    try {
      await rpc(from, "connect_peer", { address: `/ip4/127.0.0.1/tcp/${P2P[to]}/p2p/${peerId(toPk)}` });
      await sleep(3000);
      const r = await rpc(from, "open_channel", { pubkey: toPk, funding_amount: FUND, public: true });
      console.log(`opening ${from} -> ${to}: ${r.temporary_channel_id}`);
      await sleep(20000);
    } catch (e) {
      console.log(`${from} -> ${to} not opened yet: ${e.message}. Is the ${from} address funded? Retrying in 60 s.`);
      await sleep(60000);
    }
  }
}

const hubPk = await ensure("buyer", "hub");
const vendorPk = await ensure("hub", "vendor");
for (;;) {
  const a = (await channels("buyer")).find((c) => c.pubkey === hubPk);
  const b = (await channels("hub")).find((c) => c.pubkey === vendorPk);
  const sa = a && stateOf(a), sb = b && stateOf(b);
  console.log(`buyer->hub: ${sa ?? "none"} · hub->vendor: ${sb ?? "none"}`);
  if (/ready/i.test(sa ?? "") && /ready/i.test(sb ?? "")) {
    console.log("Both channels ready. Handoff can take payments.");
    break;
  }
  await sleep(30000);
}
