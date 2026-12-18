import { loadBrainEnv } from "../../_shared/agent-channel/brain-env.ts";
import { json } from "../respond.ts";
import type { ChannelRequest } from "../request.ts";

/** Whether the tenant's Cursor and Codex brains can open chats, and who bills each seat. */
export async function channelHealth({
  sb,
  tenantId,
}: ChannelRequest): Promise<Response> {
  const { probeCursorApiKey, cursorApiKey } =
    await import("../../_shared/agent-channel/cursor-api.ts");
  const { collectOpenChatIds } =
    await import("../../_shared/agent-channel/sticky-agent.ts");
  const { probeWorkspaceAgent } =
    await import("../../_shared/agent-channel/workspace-agent.ts");
  // Tenant keys from Carmen settings → מוחות win over env secrets.
  const env = await loadBrainEnv(sb, tenantId);
  const cursor = await probeCursorApiKey(cursorApiKey(env));
  const codex = await probeWorkspaceAgent("codex", env);
  const appEnv = Deno.env.get("APP_ENV") || Deno.env.get("VITE_APP_ENV") || "";
  const cursorChats = await collectOpenChatIds(sb, {
    tenantId,
    provider: "cursor",
    env,
  });
  const canCreate = cursor.ok;
  return json(200, {
    ok: cursor.ok,
    cursor,
    codex,
    app_env: appEnv || null,
    seats: {
      cursor: {
        bill: "cursor_cloud",
        open_chat: canCreate,
        chats: cursorChats.length,
      },
      codex: {
        bill: "chatgpt_workspace",
        open_chat: codex.ok,
        probe: codex,
      },
      grok: { bill: "grok_webhook" },
      carmen: { bill: "openai_api" },
      chatgpt: { bill: "chatgpt_workspace" },
    },
    message: cursor.ok
      ? "Cursor Direct פותח סוכן Cursor חדש לכל הודעה (סשנים מקבילים מותרים)."
      : "CURSOR_API_KEY on this project is missing or rejected (401). Preview uses Staging — set a valid User key there.",
  });
}
