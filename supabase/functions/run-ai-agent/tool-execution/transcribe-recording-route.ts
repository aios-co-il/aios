import type {} from "../../_shared/edge-runtime.d.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { createChatReadContext } from "./chat-context.ts";
import { executeGetWhatsappMediaLink } from "../executors/get-whatsapp-media-link.ts";
import { executeTranscribeRecording } from "../executors/transcribe-recording.ts";
import { fetchPublic } from "../../_shared/public-fetch.ts";

/**
 * transcribe_recording with its ports. A message's file is copied into the caller's own org, so
 * only messages of that org are read, not those of partner orgs, and inside the caller's chat scope.
 */
export function transcribeRecordingRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): unknown {
  const ownOrg = { ...context, accessibleTenantIds: [context.tenantId] };

  return executeTranscribeRecording(
    args as Parameters<typeof executeTranscribeRecording>[0],
    context,
    {
      messageMediaUrl: async (messageId) => {
        const link = await executeGetWhatsappMediaLink(
          { message_id: messageId, valid_minutes: 5 },
          ownOrg,
          createChatReadContext(ownOrg),
        );
        return typeof link.url === "string"
          ? { url: link.url }
          : { error: String(link.error ?? "אין קישור לקובץ") };
      },
      download: fetchPublic,
      background: (work) => EdgeRuntime.waitUntil(work),
    },
  );
}
