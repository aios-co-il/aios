import type {} from "../../_shared/edge-runtime.d.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { ownOrgMediaUrl } from "./own-org-media-url.ts";
import { executeTranscribeRecording } from "../executors/transcribe-recording.ts";
import { fetchPublic } from "../../_shared/public-fetch.ts";

/**
 * transcribe_recording with its ports.
 */
export function transcribeRecordingRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): unknown {
  return executeTranscribeRecording(
    args as Parameters<typeof executeTranscribeRecording>[0],
    context,
    {
      messageMediaUrl: ownOrgMediaUrl(context),
      download: fetchPublic,
      background: (work) => EdgeRuntime.waitUntil(work),
    },
  );
}
