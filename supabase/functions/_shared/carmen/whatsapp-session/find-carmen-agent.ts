import type { DbClient } from "../../supabase-clients.ts";
import type { Tables } from "../../database.types.ts";
import { loadCarmenAgent } from "../load-carmen-agent.ts";

export async function findCarmenAgent(
  supabase: DbClient,
  tenantId: string,
): Promise<Tables<"ai_agents"> | null> {
  try {
    return await loadCarmenAgent(supabase, tenantId, { activeOnly: true });
  } catch (err) {
    console.error("[carmen] Carmen agent lookup failed", tenantId, err);
    return null;
  }
}
