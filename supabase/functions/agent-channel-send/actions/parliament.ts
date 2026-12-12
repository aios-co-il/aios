import {
  applyBrainLimit,
  BRAIN,
  brainLevel,
} from "../../_shared/carmen/brain-access.ts";
import {
  cancelParliament,
  clarifyParliamentSeat,
  forceContinueParliament,
  forceSynthesizeParliament,
} from "../../_shared/agent-channel/parliament.ts";
import { json } from "../respond.ts";
import type { ChannelRequest } from "../request.ts";

const PARLIAMENT_ACTIONS = new Set([
  "cancel_parliament",
  "parliament_continue",
  "parliament_synthesize",
  "parliament_clarify",
]);

/** Whether the action steers a running parliament. */
export function isParliamentAction(action: string): boolean {
  return PARLIAMENT_ACTIONS.has(action);
}

/** Cancel, continue, synthesize or ask one seat of the conversation's parliament. */
export async function parliamentAction({
  action,
  body,
  accessRow,
}: ChannelRequest): Promise<Response> {
  const conversationId = String(body.conversation_id || "");
  if (action === "parliament_clarify") {
    return await clarify(conversationId, { body, accessRow });
  }
  if (!conversationId) {
    return json(400, { error: "conversation_id is required" });
  }
  if (action === "cancel_parliament") {
    await cancelParliament(conversationId);
    return json(200, { ok: true, status: "idle" });
  }
  if (action === "parliament_continue") {
    return json(200, await forceContinueParliament(conversationId));
  }
  return json(200, await forceSynthesizeParliament(conversationId));
}

/** One seat (cursor, grok or codex) answers a follow-up question. */
async function clarify(
  conversationId: string,
  { body, accessRow }: Pick<ChannelRequest, "body" | "accessRow">,
): Promise<Response> {
  const provider = String(body.provider || "");
  const question = String(body.content || body.question || "").trim();
  if (!conversationId || !question) {
    return json(400, { error: "conversation_id and content are required" });
  }
  if (provider !== "cursor" && provider !== "grok" && provider !== "codex") {
    return json(400, {
      error: "clarify only supports cursor, grok, or codex",
    });
  }
  return json(
    200,
    await clarifyParliamentSeat(
      conversationId,
      provider,
      applyBrainLimit(brainLevel(accessRow, BRAIN.parliament), question),
    ),
  );
}
