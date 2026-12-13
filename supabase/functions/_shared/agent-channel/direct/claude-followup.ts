import type { SendContext } from "../types.ts";
import { wrapDirectPrompt } from "../prompts.ts";
import {
  continuesSessions,
  deliverFollowup,
  fitsFollowup,
  sessionIdleLimitMs,
} from "../claude-session.ts";
import {
  findOpenCloudSession,
  followupStore,
  type SessionScope,
} from "../claude-session-store.ts";
import { carmenIdentityBlock, loadCarmenIdentity } from "../carmen-identity.ts";
import type { DbClient } from "../../supabase-clients.ts";

/**
 * Sends this message into the cloud session the conversation already has. Returns that
 * session's id, or null when there is none to continue or the worker did not deliver it.
 */
export async function continueOpenClaudeSession(args: {
  sb: DbClient;
  env: Record<string, string | undefined>;
  scope: SessionScope;
  ctx: SendContext;
  callback: string;
}): Promise<string | null> {
  if (!continuesSessions(args.env)) {
    return null;
  }
  // Nothing is queued yet, so a failed lookup can safely start a new session instead.
  const cloudSessionId = await findOpenCloudSession(
    args.sb,
    args.scope,
    sessionIdleLimitMs(args.env),
  ).catch((error) => {
    console.error("[claude-session] open session lookup failed", error);
    return null;
  });
  if (!cloudSessionId) {
    return null;
  }
  // The open session remembers the thread and who it is, so the follow-up carries neither.
  const prompt =
    wrapDirectPrompt({
      origin: "claude",
      userText: args.ctx.content,
      history: [],
      attachments: args.ctx.attachments,
      opening: "",
      screenContext: args.ctx.screenContext,
    }) + args.callback;
  if (!fitsFollowup(prompt)) {
    return null;
  }
  const sent = await deliverFollowup({
    store: followupStore(args.sb, args.scope, cloudSessionId),
    prompt,
  });
  return sent ? cloudSessionId : null;
}

/** A new session's first message: Carmen's identity, the recent thread, the task and the screen. */
export async function firstClaudePrompt(
  sb: DbClient,
  ctx: SendContext,
): Promise<string> {
  const identity = await loadCarmenIdentity(sb, ctx.tenantId, ctx.userId);
  return wrapDirectPrompt({
    origin: "claude",
    userText: ctx.content,
    history: ctx.history,
    attachments: ctx.attachments,
    opening: carmenIdentityBlock(identity),
    screenContext: ctx.screenContext,
  });
}
