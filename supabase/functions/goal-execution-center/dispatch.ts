import {
  handleManualGuidance,
  handleRunIteration,
} from "./actions/autonomous.ts";
import { handleCreate } from "./actions/create.ts";
import {
  handleAddBlocker,
  handleAddMilestone,
  handleLinkTask,
  handleResolveBlocker,
  handleUpdate,
} from "./actions/mutations.ts";
import {
  handleAutonomousStatus,
  handleFindDuplicates,
  handleGet,
  handleList,
  handleReport,
} from "./actions/query.ts";
import type { GoalExecutionContext } from "./context.ts";
import { json } from "./respond.ts";

/** Routes one action name to its handler. */
export async function dispatchGoalExecutionAction(
  action: string,
  ctx: GoalExecutionContext,
): Promise<Response> {
  if (action === "list") {
    return handleList(ctx);
  }
  if (action === "get") {
    return handleGet(ctx);
  }
  if (action === "find_duplicates") {
    return handleFindDuplicates(ctx);
  }
  if (action === "create" || action === "autonomous_create") {
    return handleCreate(ctx, action);
  }
  if (action === "update") {
    return handleUpdate(ctx);
  }
  if (action === "add_milestone") {
    return handleAddMilestone(ctx);
  }
  if (action === "add_blocker") {
    return handleAddBlocker(ctx);
  }
  if (action === "resolve_blocker") {
    return handleResolveBlocker(ctx);
  }
  if (action === "link_task") {
    return handleLinkTask(ctx);
  }
  if (action === "report") {
    return handleReport(ctx);
  }
  if (action === "autonomous_status") {
    return handleAutonomousStatus(ctx);
  }
  if (action === "manual_guidance") {
    return handleManualGuidance(ctx);
  }
  if (action === "autonomous_run_iteration" || action === "run_iteration") {
    return handleRunIteration(ctx);
  }
  return json({ error: `unknown action: ${action}` }, 400);
}
