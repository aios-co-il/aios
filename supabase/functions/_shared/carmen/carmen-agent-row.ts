/**
 * Reads a tenant's Carmen agent row and the org's name for her (AIO-592). Kept apart from `load-carmen-agent.ts`, which
 * also reads the caller's character, so the character code can read the agent without a cycle.
 */

import type { Tables } from "../database.types.ts";
import type { DbClient } from "../supabase-clients.ts";
import { orgAssistantName, orgDefaultAssistantName } from "./assistant-name.ts";
import {
  CARMEN_AGENT_FILTER,
  pickActiveCarmenAgent,
  pickCarmenAgent,
} from "./carmen-agent.ts";

type Db = Pick<DbClient, "from">;

/** Enough rows to hold every Carmen candidate a tenant has. */
const CANDIDATE_LIMIT = 50;

/**
 * The tenant's Carmen agent (`pickCarmenAgent`). With `activeOnly`, null when she is inactive,
 * even if another Carmen-named agent is active. Throws when the read fails.
 */
export async function loadCarmenAgent(
  db: Db,
  tenantId: string,
  { activeOnly }: { activeOnly: boolean },
): Promise<Tables<"ai_agents"> | null> {
  const { data, error } = await db
    .from("ai_agents")
    .select("*")
    .eq("tenant_id", tenantId)
    .or(CARMEN_AGENT_FILTER)
    .limit(CANDIDATE_LIMIT);
  if (error) {
    throw new Error(`ai_agents read failed: ${error.message}`);
  }
  return activeOnly ? pickActiveCarmenAgent(data) : pickCarmenAgent(data);
}

/** The org's name for its assistant; the org's default when it has no Carmen agent or the read fails. */
export async function loadOrgAssistantName(
  db: Db,
  tenantId: string,
): Promise<string> {
  try {
    return orgAssistantName(
      await loadCarmenAgent(db, tenantId, { activeOnly: false }),
      tenantId,
    );
  } catch (err) {
    console.error("[assistant-name] org name load failed", tenantId, err);
    return orgDefaultAssistantName(tenantId);
  }
}
