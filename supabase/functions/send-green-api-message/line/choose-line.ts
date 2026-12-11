// send-green-api-message: the Green line a send goes out on, with its
// instance id and token.
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import { sendLine } from "../../_shared/report-sender/text-line.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import { liveLineDeps } from "./line-deps.ts";

export type GreenLine = {
  line: SenderLine;
  instanceId: string;
  apiToken: string;
};

const NOT_CONFIGURED =
  "Green API not configured for your account. Please set up your connection in Settings.";

/**
 * The named line the caller may use (or one shared with the tenant), else
 * the caller's own line; or the answer that refuses the send.
 */
export async function chooseGreenLine(input: {
  isServiceRole: boolean;
  tenantId: string;
  userId: string;
  integrationId: string | undefined;
  superAdmin: boolean;
}): Promise<GreenLine | Response> {
  const step = await sendLine(liveLineDeps(serviceClient()), {
    type: "green_api",
    ...input,
  });
  if ("refusal" in step) {
    return reply(step.refusal.body, step.refusal.status);
  }
  const line = step.line;
  const instanceId = line && lineSetting(line.settings, "instance_id");
  if (!line?.api_key || !instanceId) {
    console.error(
      "Green API integration not configured for user:",
      input.userId,
    );
    return reply({ error: NOT_CONFIGURED }, 400);
  }
  return { line, instanceId, apiToken: line.api_key };
}
