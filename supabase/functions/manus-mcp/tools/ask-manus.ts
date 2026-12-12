import { createManusTask, sendManusMessage } from "../manus-api.ts";
import { findActiveTask, logDispatch } from "../dispatch-log.ts";
import type { ManusCall, ToolArgs } from "./contracts.ts";

export async function askManusTool(
  args: ToolArgs,
  ctx: ManusCall,
): Promise<string> {
  const { apiKey, recentCtx, notifyInstruction } = ctx;
  const request = String(args?.request ?? "").trim();
  if (!request) {
    throw new Error("ask_manus requires a non-empty 'request'.");
  }
  const context = String(args?.context ?? "").trim();
  const agentProfile = String(args?.agent_profile ?? "manus-1.6").trim();

  const prompt =
    `[Carmen → Manus · REQUEST]\n` +
    `Requested by Carmen (AIOS agent), on behalf of David.\n\n` +
    `${request}\n` +
    (context ? `\nContext:\n${context}\n` : ``) +
    recentCtx +
    notifyInstruction;

  // Session continuity: reuse active task if available
  const activeTask = await findActiveTask(ctx.tenantId);
  let taskId: string,
    taskUrl: string,
    shareUrl: string,
    continued = false;
  if (activeTask) {
    const result = await sendManusMessage(
      apiKey,
      activeTask.taskId,
      prompt,
      agentProfile,
    );
    if (result.taskId) {
      // Successfully continued existing session
      ({ taskId, taskUrl, shareUrl } = result);
      continued = true;
    } else {
      // sendMessage failed — create a new task
      ({ taskId, taskUrl, shareUrl } = await createManusTask(
        apiKey,
        prompt,
        agentProfile,
        request.slice(0, 120),
      ));
    }
  } else {
    ({ taskId, taskUrl, shareUrl } = await createManusTask(
      apiKey,
      prompt,
      agentProfile,
      request.slice(0, 120),
    ));
  }
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    taskId,
    prompt: request,
    taskUrl,
    shareUrl,
    continued,
  });

  const sessionNote = continued
    ? " (continued existing session)"
    : " (new task in AfterLead project)";
  return (
    `✅ Dispatched your request to Manus${sessionNote}. Manus is now working on it and will notify David on WhatsApp when finished.\n` +
    `Task: ${taskUrl}\n` +
    (shareUrl && shareUrl !== taskUrl ? `Share: ${shareUrl}` : ``)
  ).trim();
}
