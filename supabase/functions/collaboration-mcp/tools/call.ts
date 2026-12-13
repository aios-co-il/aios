// Runs one tools/call by name, in the tenant the bearer resolved to.

import { sb } from "../config.ts";
import { listAgents, registerAgent } from "./agents.ts";
import { insertMessage, json } from "./common.ts";
import { getMessages } from "./messages.ts";
import { handoffTask, updateTask } from "./task-progress.ts";
import { claimTask, createTask, listTasks } from "./tasks.ts";

export async function callTool(
  name: string,
  args: Record<string, unknown>,
  tenantId: string | null,
): Promise<string> {
  const client = sb();
  if (name === "register_agent") {
    return registerAgent(client, args, tenantId);
  }
  if (name === "list_agents") {
    return listAgents(client, tenantId);
  }
  if (name === "create_task") {
    return createTask(client, args, tenantId);
  }
  if (name === "list_tasks") {
    return listTasks(client, args, tenantId);
  }
  if (name === "claim_task") {
    return claimTask(client, args, tenantId);
  }
  if (name === "update_task") {
    return updateTask(client, args, tenantId);
  }
  if (name === "handoff_task") {
    return handoffTask(client, args, tenantId);
  }
  if (name === "send_message") {
    return json(await insertMessage(tenantId, args));
  }
  if (name === "get_messages") {
    return getMessages(client, args, tenantId);
  }
  throw new Error(`Unknown tool: ${name}`);
}
