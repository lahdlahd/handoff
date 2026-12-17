import { config } from "../config";
import { mockFiberClient } from "./mock";
import { rpcFiberClient } from "./rpc";
import type { FiberClient } from "./types";

export * from "./types";

let client: FiberClient | undefined;

/** The Fiber client for this process: mock or real, chosen by FIBER_MODE. */
export function fiber(): FiberClient {
  if (!client) client = config.fiberMode === "fiber" ? rpcFiberClient() : mockFiberClient();
  return client;
}

/** Naira → Fiber base units (shannons), at the fixed demo rate. */
export function toBaseUnits(naira: number): bigint {
  return BigInt(Math.round((naira / config.nairaPerUnit) * config.baseUnitsPerUnit));
}

/** Fiber base units → naira, at the fixed demo rate. */
export function toNaira(base: bigint): number {
  return Math.round((Number(base) / config.baseUnitsPerUnit) * config.nairaPerUnit);
}
