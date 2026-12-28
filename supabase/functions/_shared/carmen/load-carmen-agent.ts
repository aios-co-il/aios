/**
 * Loads a tenant's Carmen agent and the names she goes by (AIO-592). Every edge lookup of "the
 * org's Carmen" goes through `loadCarmenAgent`, so the flag-first rule in `carmen-agent.ts` holds
 * everywhere.
 */

import type { DbClient } from "../supabase-clients.ts";
import { personalAssistantName } from "./assistant-name.ts";
import { loadCarmenAgent, loadOrgAssistantName } from "./carmen-agent-row.ts";
import { loadCallerPersona } from "./persona-runtime.ts";

type Db = Pick<DbClient, "from">;

export { loadCarmenAgent, loadOrgAssistantName };

/** The name a user's own surface shows: their character, else the org's name. */
export async function loadPersonalAssistantName(
  db: Db,
  tenantId: string,
  userId: string | null,
): Promise<string> {
  const [orgName, persona] = await Promise.all([
    loadOrgAssistantName(db, tenantId),
    loadCallerPersona(db, tenantId, userId),
  ]);
  return personalAssistantName(persona?.displayName, orgName);
}
