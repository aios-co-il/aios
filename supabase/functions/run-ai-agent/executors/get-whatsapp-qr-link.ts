import { assertGatewayLineAccess } from "./gateway-line-access.ts";
import { invokeExecutorFunction } from "./invoke-executor-function.ts";
import { lineManagerRefusal } from "./line-manager.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type GetWhatsappQrLinkArgs = { integrationId: string };

export async function executeGetWhatsappQrLink(
  args: GetWhatsappQrLinkArgs,
  context: ToolExecutionContext,
) {
  const { supabase } = context;
  const refusal = lineManagerRefusal(context);
  if (refusal) {
    return { error: refusal };
  }

  await assertGatewayLineAccess(context, args.integrationId);
  const res = await invokeExecutorFunction(supabase, "manage-manus-wa", {
    action: "get_qr_link",
    integrationId: args.integrationId,
  });
  const data = res.data;
  if (!res.ok) {
    return { error: data.error || `get_qr_link failed [${res.status}]` };
  }
  return data;
}
