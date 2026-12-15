// A scheduled report as its picture: the report's summary photographed by the
// render worker (report_shot), with the report message and link as caption.
// Only the Manus line takes a file from the worker (send-green-api-file needs
// a signed-in user), so a Green API line, a missing picture or a refused file
// send leaves the report to go out as text.
import { reportSenderFunction } from "../_shared/report-sender/routes.ts";
import type { ReportSenderType } from "../_shared/report-sender/types.ts";
import type {
  FunctionReply,
  ScheduleForWhatsApp,
  WhatsAppChannelDeps,
} from "./whatsapp-channel.ts";

/** Who a scheduled report goes to, and from which line, for the send functions. */
export function reportRecipient(
  schedule: ScheduleForWhatsApp,
  integrationId: string,
) {
  return {
    clientId: schedule.client_id,
    tenantId: schedule.tenant_id,
    groupId: schedule.whatsapp_group_id || schedule.clients?.whatsapp_group_id,
    phoneNumber: schedule.phone || schedule.clients?.phone,
    senderUserId: schedule.created_by,
    integrationId,
    // Logged on the client card once, from report_deliveries.
    sendKind: "report",
    sendRef: schedule.id,
  };
}

/**
 * The file send's reply, or null when the report should go out as text. A
 * 202 (delivery unknown) is returned as is, so the text is never sent after a
 * picture that may have arrived.
 */
export async function sendWithPicture(
  deps: WhatsAppChannelDeps,
  lineType: ReportSenderType,
  recipient: Record<string, unknown>,
  caption: string,
  shareUrl: string | undefined,
): Promise<FunctionReply | null> {
  if (lineType !== "manus_wa" || !shareUrl || !deps.reportPicture) {
    return null;
  }
  const imageUrl = await deps
    .reportPicture(String(recipient.tenantId), shareUrl)
    .catch((error) => {
      console.warn("[scheduled-report-worker] report picture failed", error);
      return null;
    });
  if (!imageUrl) {
    return null;
  }

  const reply = await deps.callFunction(
    reportSenderFunction(lineType, "file"),
    {
      ...recipient,
      imageUrl,
      mimeType: "image/jpeg",
      caption,
    },
  );
  if (reply.ok) {
    return reply;
  }
  console.warn("[scheduled-report-worker] picture send refused, sending text", {
    status: reply.status,
    detail: reply.text.slice(0, 200),
  });
  return null;
}
