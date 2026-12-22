import type { DbClient } from "../../supabase-clients.ts";
import { z } from "npm:zod@3.25.76";

/** Keep the legacy empty-list and per-row fallback at the stored session boundary. */
export function readSessionRows(value: unknown) {
  return sessionRows.parse(value);
}

/** Keep query failures distinct from an empty set of recent sessions. */
export async function loadOpenChatRows(
  sb: DbClient,
  tenantId: string,
  provider: string,
) {
  const { data, error } = await sb
    .from("agent_channel_sessions")
    .select("external_session_id")
    .eq("tenant_id", tenantId)
    .eq("provider", provider)
    .not("external_session_id", "is", null)
    .order("last_activity_at", { ascending: false })
    .limit(5);

  if (error) {
    throw error;
  }

  return readSessionRows(data);
}

const sessionRows = z
  .array(z.object({ external_session_id: z.unknown().optional() }).catch({}))
  .catch([]);
