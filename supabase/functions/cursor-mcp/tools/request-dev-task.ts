import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { sbClient } from "../config.ts";
import {
  recentDispatchContext,
  resolveDispatchMeta,
  teachingBlock,
} from "../dispatch-context.ts";
import type { FireResult } from "../fire-result.ts";
import { fireCursorAgent, formatDispatchReply } from "../fire.ts";
import { logDispatch } from "../dispatch-log.ts";

/** The request_dev_task tool's schema. */
export const requestDevTaskSchema = {
  name: "request_dev_task",
  description:
    "Send a software-development task to Cursor (David's coding Cloud Agent). " +
    "Cursor reads the AIOS repository, implements the change on a branch, and opens a pull request — " +
    "the same way David asks Cursor to fix a bug or build a feature. " +
    "Use for bug fixes, new features, refactors, edge-function changes, DB/ops fixes, or config work. " +
    "Asynchronous: returns a Cursor agent URL to track progress; the PR appears once Cursor finishes. " +
    "Write the task clearly and self-contained, like a ticket for a senior engineer.",
  inputSchema: {
    type: "object",
    properties: {
      task: {
        type: "string",
        description:
          "Clear, self-contained description of the development work to perform.",
      },
      branch: {
        type: "string",
        description: "Optional base branch (startingRef). Default: develop.",
      },
      goal_id: {
        type: "string",
        description:
          "Optional execution/autonomous goal id — reuses that goal's sticky Cursor agent (bc-…) instead of opening a new one.",
      },
      context: {
        type: "string",
        description:
          "Optional extra context: error logs, file paths, links, constraints, acceptance criteria.",
      },
    },
    required: ["task"],
  },
};

/** The request_dev_task tool. */
export async function requestDevTaskTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const task = String(args?.task ?? "").trim();
  if (!task) {
    throw new Error("request_dev_task requires a non-empty 'task'.");
  }
  const branch = String(args?.branch ?? "").trim();
  const context = String(args?.context ?? "").trim();
  let callbackBlock = "";
  const sb = sbClient();
  if (ctx.tenantId && sb) {
    const { buildAiosCallbackBlock } =
      await import("../../_shared/agent-channel/callback-block.ts");
    callbackBlock = await buildAiosCallbackBlock(sb, {
      tenantId: ctx.tenantId,
      conversationIdHint:
        String(args?.conversation_id ?? "").trim() || undefined,
      messageHint: task,
      contextHint: context,
      origin: "cursor",
    });
  }
  const text =
    `[Carmen → Cursor · DEV TASK]\n` +
    `Requested by Carmen (AIOS agent), on behalf of David.\n\n` +
    `Task:\n${task}\n` +
    `\nBase/target branch: ${branch || "develop"}\n` +
    (context ? `\nContext:\n${context}\n` : ``) +
    `\nPlease implement this in the AIOS codebase and open a pull request against the base/target branch above when done.` +
    (await recentDispatchContext(ctx.tenantId)) +
    teachingBlock(ctx.tenantId) +
    callbackBlock;
  const meta = await resolveDispatchMeta(
    ctx.tenantId,
    context,
    task,
    "request_dev_task",
  );
  const goalId = String(args?.goal_id ?? "").trim();
  let fired: FireResult;
  if (goalId && ctx.tenantId && sb) {
    const { data: goalRow } = await sb
      .from("goals")
      .select("id, title, objective, constraints")
      .eq("id", goalId)
      .eq("tenant_id", ctx.tenantId)
      .maybeSingle();
    if (goalRow) {
      const { dispatchToGoalCursor } =
        await import("../../_shared/goal-cursor-dispatch.ts");
      const g = await dispatchToGoalCursor(sb, {
        tenantId: ctx.tenantId,
        goalId,
        goalTitle: String(goalRow.title),
        objective: goalRow.objective,
        stepTitle: task,
        stepDescription: context,
        constraints: goalRow.constraints,
        startingRef: branch || undefined,
      });
      fired = {
        id: g.cursorAgentId,
        url: g.sessionUrl,
        reused: g.reused,
        delivered: g.delivered,
        parallel: g.parallel,
      };
    } else {
      fired = await fireCursorAgent(text, {
        name: meta.displayName,
        startingRef: branch || undefined,
        tenantId: ctx.tenantId,
        fresh: true,
      });
    }
  } else {
    fired = await fireCursorAgent(text, {
      name: meta.displayName,
      startingRef: branch || undefined,
      tenantId: ctx.tenantId,
      fresh: true,
    });
  }
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    tool: "request_dev_task",
    requestText: task,
    context,
    branch,
    sessionUrl: fired.url,
    cursorAgentId: fired.id,
    humanTaskId: meta.humanTaskId,
    taskTitle: meta.taskTitle,
    displayName: meta.displayName,
    reused: fired.reused,
  });
  return formatDispatchReply("dev task", fired);
}
