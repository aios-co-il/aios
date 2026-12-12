import { getRepoSlug } from "../../_shared/github-repo.ts";
import { createManusTask } from "../manus-api.ts";
import { logDispatch } from "../dispatch-log.ts";
import type { ManusCall, ToolArgs } from "./contracts.ts";

export async function requestDevTaskTool(
  args: ToolArgs,
  ctx: ManusCall,
): Promise<string> {
  const { apiKey, recentCtx, notifyInstruction } = ctx;
  const task = String(args?.task ?? "").trim();
  if (!task) {
    throw new Error("request_dev_task requires a non-empty 'task'.");
  }
  const branch = String(args?.branch ?? "main").trim();
  const context = String(args?.context ?? "").trim();

  const prompt =
    `[Carmen → Manus · DEV TASK]\n` +
    `Requested by Carmen (AIOS agent), on behalf of David.\n\n` +
    `Repository: ${getRepoSlug()}\n` +
    `Base branch: ${branch}\n\n` +
    `Task:\n${task}\n` +
    (context ? `\nContext:\n${context}\n` : ``) +
    recentCtx +
    `\n\nPlease implement this in the AIOS codebase and open a pull request when done.` +
    notifyInstruction;

  // Dev tasks always open a fresh task (each PR needs its own context)
  const { taskId, taskUrl, shareUrl } = await createManusTask(
    apiKey,
    prompt,
    "manus-1.6",
    task.slice(0, 120),
  );
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    taskId,
    prompt: task,
    taskUrl,
    shareUrl,
  });

  return (
    `✅ Dispatched the dev task to Manus (new task in AfterLead project). Manus is now working on it and will open a pull request when finished.\n` +
    `Task: ${taskUrl}\n` +
    (shareUrl && shareUrl !== taskUrl ? `Share: ${shareUrl}` : ``)
  ).trim();
}
