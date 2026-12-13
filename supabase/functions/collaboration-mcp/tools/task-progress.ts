// Tools update_task and handoff_task: progress on a task the agent owns.

import {
  type Args,
  type Client,
  cleanAgent,
  insertMessage,
  json,
  scopeAgent,
} from "./common.ts";

export async function updateTask(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  const agent = cleanAgent(args.agent);
  const status = String(args.status);
  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (args.pull_request_url) {
    patch.pull_request_url = String(args.pull_request_url);
  }
  if (args.preview_url) {
    patch.preview_url = String(args.preview_url);
  }
  if (args.metadata) {
    patch.metadata = args.metadata;
  }
  if (status === "completed") {
    patch.completed_at = new Date().toISOString();
  }
  let query = client
    .from("agent_collaboration_tasks")
    .update(patch)
    .eq("id", String(args.task_id))
    .eq("assigned_to", agent);
  query = tenantId
    ? query.eq("tenant_id", tenantId)
    : query.is("tenant_id", null);
  const { data, error } = await query.select().maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("Task not found or agent does not own it.");
  }
  if (args.message) {
    await insertMessage(tenantId, {
      task_id: data.id,
      sender: agent,
      message_type: status === "completed" ? "result" : "status",
      body: args.message,
    });
  }
  if (["completed", "cancelled"].includes(status)) {
    await scopeAgent(
      client
        .from("agent_collaboration_agents")
        .update({ current_task_id: null, status: "online" }),
      agent,
      tenantId,
    );
  }
  return json(data);
}

export async function handoffTask(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  const from = cleanAgent(args.from_agent);
  const to = cleanAgent(args.to_agent);
  let query = client
    .from("agent_collaboration_tasks")
    .update({
      assigned_to: to,
      status: "claimed",
      claimed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", String(args.task_id))
    .eq("assigned_to", from);
  query = tenantId
    ? query.eq("tenant_id", tenantId)
    : query.is("tenant_id", null);
  const { data, error } = await query.select().maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("Task not found or source agent does not own it.");
  }
  await insertMessage(tenantId, {
    task_id: data.id,
    sender: from,
    recipient: to,
    message_type: "handoff",
    body: args.message,
  });
  await scopeAgent(
    client
      .from("agent_collaboration_agents")
      .update({ current_task_id: null, status: "online" }),
    from,
    tenantId,
  );
  await scopeAgent(
    client
      .from("agent_collaboration_agents")
      .update({ current_task_id: data.id, status: "busy" }),
    to,
    tenantId,
  );
  return json(data);
}
