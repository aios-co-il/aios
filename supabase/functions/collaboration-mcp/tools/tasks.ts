// Tools create_task, list_tasks and claim_task: the shared task board.

import {
  type Args,
  type Client,
  cleanAgent,
  json,
  scopeAgent,
} from "./common.ts";

export async function createTask(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  const createdBy = cleanAgent(args.agent);
  const title = String(args.title || "").trim();
  if (!title) {
    throw new Error("Task title is required.");
  }
  const assigned = args.assigned_to ? cleanAgent(args.assigned_to) : null;
  const { data, error } = await client
    .from("agent_collaboration_tasks")
    .insert({
      tenant_id: tenantId,
      title,
      description: String(args.description || ""),
      priority: String(args.priority || "normal"),
      created_by: createdBy,
      assigned_to: assigned,
      branch: args.branch || null,
      acceptance_criteria: Array.isArray(args.acceptance_criteria)
        ? args.acceptance_criteria.map(String)
        : [],
      metadata: args.metadata || {},
    })
    .select()
    .single();
  if (error) {
    throw error;
  }
  return json(data);
}

export async function listTasks(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  let query = client
    .from("agent_collaboration_tasks")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(Math.min(Number(args.limit || 50), 100));
  query = tenantId
    ? query.eq("tenant_id", tenantId)
    : query.is("tenant_id", null);
  if (args.status) {
    query = query.eq("status", String(args.status));
  }
  if (args.assigned_to) {
    query = query.eq("assigned_to", cleanAgent(args.assigned_to));
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return json(data);
}

export async function claimTask(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  const agent = cleanAgent(args.agent);
  let query = client
    .from("agent_collaboration_tasks")
    .update({
      assigned_to: agent,
      status: "claimed",
      claimed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", String(args.task_id))
    .eq("status", "open")
    .or(`assigned_to.is.null,assigned_to.eq.${agent}`);
  query = tenantId
    ? query.eq("tenant_id", tenantId)
    : query.is("tenant_id", null);
  const { data, error } = await query.select().maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("Task is unavailable or already claimed.");
  }
  await scopeAgent(
    client.from("agent_collaboration_agents").update({
      current_task_id: data.id,
      status: "busy",
      last_seen_at: new Date().toISOString(),
    }),
    agent,
    tenantId,
  );
  return json(data);
}
