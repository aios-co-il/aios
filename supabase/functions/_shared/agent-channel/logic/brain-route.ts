// A brain route row narrowed to the providers and route types channel code knows.

import type { Database } from "../../database.types.ts";
import type { BrainRouteRow } from "../types.ts";

/** Narrow generated database strings before exposing a route to channel code. */
export function parseBrainRoute(
  row: Database["public"]["Tables"]["agent_brain_routes"]["Row"] | null,
): BrainRouteRow | null {
  if (!row) {
    return null;
  }

  const { route_type, provider, config } = row;
  if (
    route_type !== "internal" &&
    route_type !== "direct_channel" &&
    route_type !== "parliament"
  ) {
    console.warn("[agent-channel] unknown route_type", row.id, route_type);
    return null;
  }

  if (
    provider !== null &&
    provider !== "cursor" &&
    provider !== "grok" &&
    provider !== "codex" &&
    provider !== "claude" &&
    provider !== "chatgpt" &&
    provider !== "internal" &&
    provider !== "parliament"
  ) {
    console.warn("[agent-channel] unknown provider", row.id, provider);
    return null;
  }

  return {
    ...row,
    route_type,
    provider,
    config:
      config && typeof config === "object" && !Array.isArray(config)
        ? config
        : {},
  };
}
