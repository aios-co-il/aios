// Tools register_agent and list_agents: teammates and their heartbeat.

import { type Args, type Client, cleanAgent, json } from "./common.ts";

export async function registerAgent(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  const agent = cleanAgent(args.agent);
  const row = {
    tenant_id: tenantId,
    agent_key: agent,
    display_name: String(args.display_name || agent),
    capabilities: Array.isArray(args.capabilities)
      ? args.capabilities.map(String)
      : [],
    status: String(args.status || "online"),
    metadata: args.metadata || {},
    last_seen_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await client
    .from("agent_collaboration_agents")
    .upsert(row, { onConflict: "tenant_id,agent_key" })
    .select()
    .single();
  if (error) {
    throw error;
  }
  return json(data);
}

export async function listAgents(
  client: Client,
  tenantId: string | null,
): Promise<string> {
  let query = client
    .from("agent_collaboration_agents")
    .select("*")
    .order("last_seen_at", { ascending: false });
  query = tenantId
    ? query.eq("tenant_id", tenantId)
    : query.is("tenant_id", null);
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return json(data);
}
