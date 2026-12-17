import { config } from "@/lib/config";
import { fiber } from "@/lib/fiber";
import { route } from "@/lib/http";
import { nodeView } from "@/lib/services/views";

// Top-bar pill: "● Node online · Testnet".
export const GET = route(async () => {
  const n = nodeView(await fiber().status());
  return { online: n.online, mode: n.mode, network: n.network, refundMode: config.refundMode, error: n.error };
});
