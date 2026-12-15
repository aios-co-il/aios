// Helpers every collaboration tool uses: agent keys, JSON output, the
// tenant scope of an agent row and the message insert.

import { sb } from "../config.ts";

export type Client = ReturnType<typeof sb>;
export type Args = Record<string, unknown>;

/** Narrows an agent-row query to one agent in the caller's tenant. */
export function scopeAgent(query: any, agent: string, tenantId: string | null) {
  const scoped = query.eq("agent_key", agent);
  return tenantId
    ? scoped.eq("tenant_id", tenantId)
    : scoped.is("tenant_id", null);
}

export function cleanAgent(value: unknown): string {
  const agent = String(value || "")
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(agent)) {
    throw new Error("Invalid agent key.");
  }
  return agent;
}

export function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export async function insertMessage(
  tenantId: string | null,
  args: Record<string, unknown>,
) {
  const row = {
    tenant_id: tenantId,
    task_id: args.task_id || null,
    sender: cleanAgent(args.sender),
    recipient: args.recipient ? cleanAgent(args.recipient) : null,
    message_type: String(args.message_type || "message"),
    body: String(args.body || "").trim(),
    metadata:
      args.metadata && typeof args.metadata === "object" ? args.metadata : {},
  };
  if (!row.body) {
    throw new Error("Message body is required.");
  }
  const { data, error } = await sb()
    .from("agent_collaboration_messages")
    .insert(row)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}
