/**
 * Carmen's and Claude's site tools (docs/site-cms-plan.md §3.7). They run as the calling user,
 * marked as claude or carmen in the history, through the same write module as the editing screen.
 * They only save drafts: site_publish queues an approval card, and publishes only on the run
 * that a person's approval starts.
 */
import { SiteWriteError } from "../editor.ts";
import type { SiteToolName } from "../../carmen/site-tools.ts";
import type { SiteToolContext, SiteToolHandler } from "./context.ts";
import { SITE_READ_HANDLERS } from "./read-tools.ts";
import { SITE_WRITE_HANDLERS } from "./write-tools.ts";
import { SITE_POST_HANDLERS } from "./post-tools.ts";
import { publishTool } from "./publish-tool.ts";

const HANDLERS: Record<SiteToolName, SiteToolHandler> = {
  ...SITE_READ_HANDLERS,
  ...SITE_WRITE_HANDLERS,
  ...SITE_POST_HANDLERS,
  site_publish: publishTool,
};

/** Runs one site tool; a refusal comes back as `{ error, message, issues }` for the model. */
export async function executeSiteTool(
  name: SiteToolName,
  args: Record<string, unknown>,
  ctx: SiteToolContext,
): Promise<unknown> {
  if (!ctx.actorUserId) {
    return {
      error: "human_requester_required",
      message: "עריכת האתר רק בבקשה של משתמש מזוהה עם הרשאת עריכת האתר.",
    };
  }
  try {
    // The approved publish keeps the actor kind its card was opened with.
    const actor =
      ctx.approved &&
      (args.actor_kind === "claude" || args.actor_kind === "carmen")
        ? args.actor_kind
        : ctx.actorKind;
    const store = await ctx.open(actor);
    return await HANDLERS[name]({
      args,
      store,
      ctx: { ...ctx, actorKind: actor },
    });
  } catch (error) {
    if (error instanceof SiteWriteError) {
      return {
        error: error.code,
        message: error.message,
        issues: error.issues,
      };
    }
    throw error;
  }
}
