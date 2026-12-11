import { requireAuth } from "../../_shared/security.ts";
import { createCreativeAgent } from "../cursor/create-agent.ts";
import {
  CREATIVE_DIRECT_NAME,
  CREATIVE_DIRECT_OPEN_MARKER,
} from "../creative-direct/identity.ts";
import { buildOpenPrompt } from "../creative-direct/open-prompt.ts";
import { getCreativeSticky } from "../creative-direct/sticky.ts";
import { sb } from "../db.ts";
import { json } from "../http.ts";
import type { CreativeRequest } from "../request/read.ts";

/** status reports the tenant's Creative Direct chat; ensure opens one when none exists. */
export async function statusOrEnsure({
  req,
  action,
  tenantId,
}: CreativeRequest): Promise<Response> {
  const auth = await requireAuth(req);
  if (!auth) {
    return json({ error: "unauthorized" }, 401);
  }
  const apiKey = Deno.env.get("CURSOR_API_KEY") || "";
  if (!apiKey) {
    return json({ error: "CURSOR_API_KEY is not configured" }, 500);
  }
  const existing = await getCreativeSticky(tenantId);
  if (action === "status" || (action === "ensure" && existing)) {
    return json({
      ok: true,
      open: Boolean(existing),
      agent_url: existing?.url ?? "",
      cursor_agent_id: existing?.id ?? "",
      reused: Boolean(existing),
    });
  }
  const openPrompt = await buildOpenPrompt(tenantId);
  const fired = await createCreativeAgent(
    apiKey,
    openPrompt,
    CREATIVE_DIRECT_NAME,
  );
  await sb()
    .from("cursor_dispatches")
    .insert({
      tenant_id: tenantId,
      tool: "ask_cursor",
      request_text: `${CREATIVE_DIRECT_OPEN_MARKER} chat`,
      context: "ensure",
      session_url: fired.url,
      cursor_agent_id: fired.id,
      status: "dispatched",
    });
  return json({
    ok: true,
    open: true,
    agent_url: fired.url,
    cursor_agent_id: fired.id,
    reused: false,
  });
}
