// send-manus-wa-message: the Manus line the send goes out from (sendLine via
// sender-access.ts), with its instance id and key.
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { liveLineDeps } from "../line.ts";
import { reply } from "../respond.ts";
import { senderLine } from "../sender-access.ts";

export type ManusLine = {
  line: SenderLine;
  instanceId: string;
  apiKey: string;
};

/** The line to send from, or the response that refuses the send. */
export async function chooseManusLine(input: {
  isServiceRole: boolean;
  tenantId: string;
  userId: string;
  integrationId: string | undefined;
  superAdmin: boolean;
}): Promise<ManusLine | Response> {
  const lineStep = await senderLine(liveLineDeps(serviceClient()), {
    type: "manus_wa",
    ...input,
  });
  if (lineStep instanceof Response) {
    return lineStep;
  }
  if ("refusal" in lineStep) {
    return reply(lineStep.refusal.body, lineStep.refusal.status);
  }
  const line = lineStep.line;
  const instanceId = line && lineSetting(line.settings, "instance_id");
  if (!line?.api_key || !instanceId) {
    return reply({ error: "Manus WhatsApp not configured" }, 400);
  }
  return { line, instanceId, apiKey: line.api_key };
}
