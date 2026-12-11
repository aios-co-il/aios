import { sb } from "../db.ts";
import { CREATIVE_DIRECT_OPEN_MARKER } from "./identity.ts";

/** The tenant's open Creative Direct agent, or the one forced by env. */
export async function getCreativeSticky(
  tenantId: string,
): Promise<{ id: string; url: string } | null> {
  const forced = Deno.env.get("CURSOR_CREATIVE_STICKY_AGENT_ID") || "";
  if (forced.startsWith("bc-")) {
    return { id: forced, url: `https://cursor.com/agents/${forced}` };
  }
  const { data } = await sb()
    .from("cursor_dispatches")
    .select("cursor_agent_id, session_url")
    .eq("tenant_id", tenantId)
    .like("request_text", `${CREATIVE_DIRECT_OPEN_MARKER}%`)
    .not("cursor_agent_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const id = String(
    (data as { cursor_agent_id?: string } | null)?.cursor_agent_id || "",
  );
  if (!id.startsWith("bc-")) {
    return null;
  }
  const url =
    String((data as { session_url?: string } | null)?.session_url || "") ||
    `https://cursor.com/agents/${id}`;
  return { id, url };
}
