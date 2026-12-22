import { assertGatewayLineAccess } from "./gateway-line-access.ts";
import { invokeExecutorFunction } from "./invoke-executor-function.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { defaultGatewayLine } from "../whatsapp-lines.ts";

type SendWhatsappViaGatewayArgs = {
  integrationId?: string;
  phone: string;
  message: string;
};

export async function executeSendWhatsappViaGateway(
  args: SendWhatsappViaGatewayArgs,
  context: ToolExecutionContext,
) {
  const line = await gatewayLineFor(args.integrationId, context);
  if ("error" in line) {
    return line;
  }
  const res = await invokeExecutorFunction(
    context.supabase,
    "manage-manus-wa",
    {
      action: "send_message",
      integrationId: line.integrationId,
      phone: args.phone,
      message: args.message,
    },
  );
  const data = res.data;
  if (!res.ok) {
    return {
      error: data.error || `send_whatsapp_via_gateway failed [${res.status}]`,
    };
  }
  return data;
}

/** The line the message leaves from: the asked one when the org may use it, else its default. */
export async function gatewayLineFor(
  requested: unknown,
  context: ToolExecutionContext,
): Promise<{ integrationId: string } | { error: string }> {
  const integrationId =
    (requested as string | undefined) ||
    (await defaultGatewayLine(context.supabase, context.tenantId));
  if (!integrationId) {
    return {
      error:
        "לארגון אין קו manus_wa פעיל לשליחת וואטסאפ. אפשר לחבר קו בהגדרות האינטגרציות.",
    };
  }
  await assertGatewayLineAccess(context, integrationId, true);
  return { integrationId };
}
