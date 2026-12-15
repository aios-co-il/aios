import { publicFunctionUrl } from "../../_shared/public-api/url.ts";
import { getManusApiKey } from "../manus-api.ts";
import { recentDispatchContext } from "../dispatch-log.ts";

/** The arguments a tools/call request passes, as the client sent them. */
export type ToolArgs = Record<string, any>;

/** Who the call acts for, as resolveContext found from the bearer. */
export type ToolCtx = { tenantId: string | null; agentId: string | null };

/** What every Manus tool needs: the tenant, its Manus key, recent dispatches and the notify line. */
export type ManusCall = {
  tenantId: string;
  agentId: string | null;
  apiKey: string;
  recentCtx: string;
  notifyInstruction: string;
};

/** Resolve the tenant's Manus key, dispatch memory and notify instruction; refuse without a tenant. */
export async function prepareManusCall(ctx: ToolCtx): Promise<ManusCall> {
  if (!ctx.tenantId) {
    throw new Error(
      "Could not resolve tenant. Make sure the MCP connection bearer is configured correctly in agent settings.",
    );
  }

  const apiKey = await getManusApiKey(ctx.tenantId);
  const recentCtx = await recentDispatchContext(ctx.tenantId);

  // Notify instruction — Manus will call manus-notify when done.
  // The bearer token is stored in MANUS_MCP_BEARER edge-function secret.
  const BEARER = Deno.env.get("MANUS_MCP_BEARER") || "<MANUS_MCP_BEARER>";
  const notifyInstruction =
    `\n\nWhen you finish, please notify David on WhatsApp by calling:\n` +
    `POST ${publicFunctionUrl("manus-notify")}\n` +
    `Headers: { "Authorization": "Bearer ${BEARER}", "Content-Type": "application/json" }\n` +
    `Body: { "tenant_id": "${ctx.tenantId}", "message": "<your concise result summary with task link>" }`;
  return {
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    apiKey,
    recentCtx,
    notifyInstruction,
  };
}
