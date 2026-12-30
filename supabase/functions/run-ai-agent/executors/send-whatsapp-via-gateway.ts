import { assertGatewayLineAccess } from "./gateway-line-access.ts";
import { invokeExecutorFunction } from "./invoke-executor-function.ts";
import { projectFileStore } from "../../_shared/project-routes/files.ts";
import {
  filesReport,
  keepEveryFile,
  type KeptFile,
} from "../../_shared/project-routes/files-to-send.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { waitForDirectSend } from "./direct-send-turn.ts";
import { defaultGatewayLine } from "../whatsapp-lines.ts";
import { singleSendRefusal } from "./single-sends-line.ts";

type SendWhatsappViaGatewayArgs = {
  integrationId?: string;
  phone: string;
  message: string;
  /** Up to 4 https links, sent after the text. */
  files?: unknown;
};

export async function executeSendWhatsappViaGateway(
  args: SendWhatsappViaGatewayArgs,
  context: ToolExecutionContext,
) {
  const line = await gatewayLineFor(args.integrationId, context);
  if ("error" in line) {
    return line;
  }
  const refusal = await singleSendRefusal(context, line.integrationId);
  if (refusal) {
    return { error: refusal };
  }
  const kept = await keepEveryFile(
    () => projectFileStore(context.supabase),
    context.tenantId,
    args.files,
  );
  if ("error" in kept) {
    return kept;
  }
  const busy = await waitForDirectSend(context, line.integrationId);
  if (busy) {
    return busy;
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
  return kept.files.length
    ? { ...data, ...(await sendFiles(context, line, args.phone, kept.files)) }
    : data;
}

/** Sends the files after the text, on the same line to the same phone; says which did not go. */
async function sendFiles(
  context: ToolExecutionContext,
  line: { integrationId: string },
  phone: string,
  files: Array<KeptFile>,
): Promise<Record<string, unknown>> {
  const unsent: Array<string> = [];
  for (const { attachment, mime } of files) {
    const { name: filename, url } = attachment;
    const sent = await invokeExecutorFunction(
      context.supabase,
      "manage-manus-wa",
      {
        action: "send_message",
        integrationId: line.integrationId,
        phone,
        file: { url, mimeType: mime, filename },
      },
    )
      .then((res) => res.ok && res.data?.success === true)
      .catch((cause) => {
        console.error("[gateway] file send failed:", cause);
        return false;
      });
    if (!sent) {
      unsent.push(filename);
    }
  }
  return filesReport(files.length, unsent);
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
