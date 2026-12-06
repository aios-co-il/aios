import type { ToolExecutionContext } from "../tool-context.ts";
import { isSiteTool } from "../../_shared/carmen/site-tools.ts";
import { executeSiteTool } from "../../_shared/site-write/tools/execute.ts";
import { editorInTenant } from "../../_shared/site-write/editor.ts";
import { databaseStore } from "../../_shared/site-write/tools/store.ts";
import { queuePublish } from "../../_shared/site-write/tools/publish-queue.ts";
import { fetchPublic } from "../../_shared/public-fetch.ts";

/**
 * Routes the site tools (docs/site-cms-plan.md §3.7). A coding agent's call (carmen-tools-mcp,
 * surface agent_direct) is recorded as claude, any other as carmen; both act as the requesting
 * user, who needs the site_editor permission in this tenant.
 */
export function siteToolRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): { result: unknown } | undefined {
  const { supabase, tenantId, actorUserId, agentId, approval, name } = context;
  if (!isSiteTool(name)) {
    return undefined;
  }
  return {
    result: executeSiteTool(name, args, {
      actorUserId,
      actorKind: context.surface === "agent_direct" ? "claude" : "carmen",
      approved: approval.outOfBand === true,
      siteOrigin: Deno.env.get("SITE_ORIGIN") ?? null,
      open: async (actorKind) =>
        databaseStore(
          supabase,
          await editorInTenant(
            supabase,
            actorUserId ?? "",
            tenantId,
            actorKind,
          ),
          fetchPublic,
        ),
      queuePublish: (request, card) =>
        queuePublish(
          supabase,
          {
            tenantId,
            requesterId: actorUserId ?? "",
            agentId: agentId || null,
          },
          request,
          card,
        ),
    }),
  };
}
