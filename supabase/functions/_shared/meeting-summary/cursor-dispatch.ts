// Sends a meeting summary job to Cursor Direct.
import { launchCloudDirect } from "../agent-channel/direct.ts";
import { cursorApiKey } from "../agent-channel/cursor-api.ts";
import {
  ensureConversation,
  loadRoute,
  resolveCarmenAgent,
} from "../agent-channel/store.ts";
import { claimSummarySend } from "./cursor-claim.ts";
import { summaryConversationTitle } from "./conversation-title.ts";
import {
  buildMeetingSummaryCursorTask,
  meetingSummaryIdempotencyKey,
} from "../meeting-summary-prompts.ts";
import { buildMeetingSummaryJob } from "./cursor-job.ts";
import type { CursorSummaryArgs, SummaryDispatch } from "./cursor-types.ts";
import { resolveSummaryUserId } from "./summary-user.ts";

export type { SummaryDispatch } from "./cursor-types.ts";

export async function dispatchMeetingSummaryToCursor(
  // deno-lint-ignore no-explicit-any
  admin: any,
  args: CursorSummaryArgs,
): Promise<SummaryDispatch> {
  if (!cursorApiKey()) {
    return { ok: false, reason: "not_configured" };
  }

  const route = await loadRoute(admin, args.tenantId, { slug: "cursor" });
  if (!route || route.provider !== "cursor") {
    return { ok: false, reason: "no_route" };
  }

  const userId = await resolveSummaryUserId(
    admin,
    args.tenantId,
    args.userId || args.createdBy,
  );
  if (!userId) {
    return { ok: false, reason: "no_user" };
  }

  const carmen = route.agent_id
    ? { id: route.agent_id }
    : await resolveCarmenAgent(admin, args.tenantId);
  const conversation = await ensureConversation(admin, {
    tenantId: args.tenantId,
    userId,
    agentId: carmen?.id ?? route.agent_id,
    route,
    title: summaryConversationTitle(args.targetName),
  });

  const job = buildMeetingSummaryJob({
    ...args,
    createdBy: args.createdBy ?? userId,
  });

  const claimKey = meetingSummaryIdempotencyKey(
    args.recordingId,
    !!args.manual,
  );
  const claimed = await claimSummarySend(admin, {
    tenantId: args.tenantId,
    conversationId: conversation.id,
    recordingId: args.recordingId,
    claimKey,
    manual: !!args.manual,
  });
  if (!claimed) {
    console.log(
      "[meeting-summary] skipped duplicate cursor dispatch",
      args.recordingId,
    );
    return {
      ok: true,
      conversation_id: conversation.id,
      session_id: "",
      external_url: null,
    };
  }

  try {
    const result = await launchCloudDirect(
      {
        tenantId: args.tenantId,
        userId,
        agentId: carmen?.id || "",
        conversationId: conversation.id,
        route,
        content: `סכם את הפגישה: ${args.targetName}`,
        inputMode: "external_channel_callback",
        idempotencyKey: claimKey,
        history: [],
      },
      "cursor",
      buildMeetingSummaryCursorTask(
        args.transcript,
        args.recordingInfo,
        args.focusPrompt || "",
      ),
      undefined,
      {
        callbackIntent: "meeting_summary",
        allowCreate: true,
        autoCreatePR: false,
        sessionMetadata: { purpose: "meeting_summary", ...job },
      },
    );
    return {
      ok: true,
      conversation_id: result.conversation_id,
      session_id: result.session_id || "",
      external_url: result.external_url ?? null,
    };
  } catch (error) {
    await admin
      .from("ai_conversation_messages")
      .update({ idempotency_key: null })
      .eq("tenant_id", args.tenantId)
      .eq("idempotency_key", claimKey);
    const detail = error instanceof Error ? error.message : String(error);
    const busy = /עדיין רץ|busy|409/i.test(detail);
    console.error("[meeting-summary] cursor direct dispatch failed:", detail);
    return { ok: false, reason: busy ? "busy" : "error", detail };
  }
}
