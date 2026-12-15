import {
  cursorSessionUrl,
  missingCursorDirectSessionError,
  resolveCursorDirectSession,
  type CursorDirectSession,
} from "../_shared/cursor-direct-session.ts";
import { runtimeEnv, sbClient } from "./config.ts";
import { followUpStickyAgent } from "./sticky-follow-up.ts";
import { touchCursorTaskSession } from "../_shared/cursor-session-tracker.ts";
import { logDispatch } from "./dispatch-log.ts";

export async function resolveDirectSessionForReply(
  sessionIdArg: string,
  tenantId: string | null,
): Promise<CursorDirectSession> {
  const explicit = String(sessionIdArg || "").trim();
  if (explicit.startsWith("bc-")) {
    return {
      sessionId: explicit,
      sessionUrl: cursorSessionUrl(explicit),
      source: "arg:session_id",
    };
  }
  const fixed = await resolveCursorDirectSession(sbClient(), {
    tenantId,
    env: runtimeEnv(),
  });
  if (!fixed) {
    throw new Error(missingCursorDirectSessionError());
  }
  return fixed;
}

export async function executeDirectSessionReply(args: {
  session: CursorDirectSession;
  message: string;
  context: string;
  originLabel: string;
  tenantId: string | null;
  agentId: string | null;
  conversationIdHint?: string | null;
}): Promise<string> {
  const apiKey = Deno.env.get("CURSOR_API_KEY") || "";
  if (!apiKey) {
    throw new Error("Cursor is not configured (set CURSOR_API_KEY secret).");
  }

  let callbackBlock = "";
  const sb = sbClient();
  if (args.tenantId && sb) {
    const { buildAiosCallbackBlock } =
      await import("../_shared/agent-channel/callback-block.ts");
    callbackBlock = await buildAiosCallbackBlock(sb, {
      tenantId: args.tenantId,
      conversationIdHint: args.conversationIdHint,
      messageHint: args.message,
      contextHint: args.context,
      origin: "cursor",
    });
  }

  const text =
    `${args.originLabel}\n` +
    `This is a reply in the fixed Cursor Direct chat — do not open a new Background Agent.\n\n` +
    `${args.message}\n` +
    (args.context ? `\nContext:\n${args.context}\n` : ``) +
    callbackBlock;

  console.log(
    `[cursor-mcp] direct_session_reply session_id=${args.session.sessionId} source=${args.session.source}`,
  );

  const followed = await followUpStickyAgent(
    apiKey,
    args.session.sessionId,
    text,
  );
  if (!followed) {
    throw new Error(
      `Cursor Direct session ${args.session.sessionId} is gone (404/410). ` +
        `Update CURSOR_DIRECT_AGENT_ID or cursor_sticky_agents for this tenant.`,
    );
  }
  if (followed.delivered === false) {
    if (args.tenantId) {
      await touchCursorTaskSession(
        sbClient()!,
        args.tenantId,
        args.session.sessionId,
        "busy",
      );
    }
    throw new Error(
      `Cursor Direct session ${args.session.sessionId} is BUSY (only one run at a time). ` +
        `The message was NOT delivered. Retry when that run finishes: ${followed.url}. ` +
        `Do not call ask_cursor or request_dev_task — those open a new Background Agent.`,
    );
  }
  if (args.tenantId) {
    await touchCursorTaskSession(
      sbClient()!,
      args.tenantId,
      args.session.sessionId,
      "running",
    );
  }
  await logDispatch({
    tenantId: args.tenantId,
    agentId: args.agentId,
    tool: "reply_to_cursor_session",
    requestText: args.message,
    context:
      `direct_session_reply;source=${args.session.source};${args.session.sessionId}` +
      (args.context ? `\n${args.context}` : ""),
    branch: "",
    sessionUrl: followed.url,
    cursorAgentId: args.session.sessionId,
  });
  return `✅ direct_session_reply — נשלח לצ׳אט Cursor הישיר (${args.session.source}) ${followed.url}`;
}
