// Tool get_messages: an agent's inbox, marked read as it is returned.

import { type Args, type Client, cleanAgent, json } from "./common.ts";

export async function getMessages(
  client: Client,
  args: Args,
  tenantId: string | null,
): Promise<string> {
  const agent = cleanAgent(args.agent);
  const limit = Math.min(Number(args.limit || 50), 100);
  let query = client
    .from("agent_collaboration_messages")
    .select("*")
    .or(`recipient.eq.${agent},recipient.is.null`)
    .order("created_at", { ascending: true })
    .limit(limit);
  query = tenantId
    ? query.eq("tenant_id", tenantId)
    : query.is("tenant_id", null);
  if (args.since) {
    query = query.gt("created_at", String(args.since));
  }
  if (args.task_id) {
    query = query.eq("task_id", String(args.task_id));
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  const unread = (data || []).filter(
    (m: { read_by?: Array<string> }) => !(m.read_by || []).includes(agent),
  );
  await Promise.all(
    unread.map((m: { id: string; read_by?: Array<string> }) =>
      client
        .from("agent_collaboration_messages")
        .update({ read_by: [...(m.read_by || []), agent] })
        .eq("id", m.id),
    ),
  );
  return json(data);
}
