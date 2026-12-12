import type {
  CallbackPayload,
  ChannelProvider,
  ChannelSessionRow,
} from "../types.ts";
import {
  completeSession,
  serviceClient,
  setConversationStatus,
} from "../store.ts";
import { onParliamentCallback } from "../parliament.ts";
import { completeDevTaskFromAgentReply } from "../../dev-tasks.ts";

const CODING_ORIGINS = new Set<ChannelProvider>([
  "cursor",
  "claude",
  "codex",
  "grok",
]);

export interface FinishedReply {
  payload: CallbackPayload;
  conversationId: string;
  session: ChannelSessionRow | null;
  tenantId: string;
  origin: ChannelProvider;
  content: string;
}

/** After a new agent answer: close its dev task and session, then advance the parliament or idle the chat. */
export async function finishAnsweredTurn(
  sb: ReturnType<typeof serviceClient>,
  reply: FinishedReply,
): Promise<void> {
  const { payload, conversationId, session, tenantId, origin, content } = reply;
  if (CODING_ORIGINS.has(origin)) {
    await completeDevTask(sb, reply);
  }
  const inParliament = !!session?.parliament_run_id || origin === "parliament";
  if (session) {
    await completeSession(sb, session.id, "completed");
  }
  if (inParliament) {
    await onParliamentCallback({
      tenantId,
      conversationId,
      origin,
      content,
      parliamentRunId:
        session?.parliament_run_id ||
        (payload.metadata?.parliament_run_id as string | undefined),
      round: payload.parliament_round ?? session?.parliament_round,
    });
  } else {
    await setConversationStatus(sb, conversationId, "idle");
  }
}

/** Mark the dev task a coding agent answered as done; a failure only warns. */
async function completeDevTask(
  sb: ReturnType<typeof serviceClient>,
  { payload, conversationId, tenantId, origin, content }: FinishedReply,
): Promise<void> {
  try {
    await completeDevTaskFromAgentReply(sb, {
      tenantId,
      conversationId,
      content,
      devTaskIdHint:
        (payload.metadata?.dev_task_id as string | undefined) ?? null,
      actor: origin,
    });
  } catch (e) {
    console.warn(
      "[agent-channel] dev task completion:",
      (e as Error)?.message ?? e,
    );
  }
}
